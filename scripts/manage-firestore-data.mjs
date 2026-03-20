import fs from 'fs';
import path from 'path';
import process from 'process';
import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '';
const DEFAULT_COLLECTIONS = ['branches', 'products', 'publicProducts', 'customers', 'sales', 'inventoryLogs'];
const IMPORTABLE_COLLECTIONS = ['branches', 'products', 'publicProducts', 'customers', 'sales', 'inventoryLogs'];
const PROTECTED_COLLECTIONS = ['settings', 'users', 'marketplaces', 'notifications', 'tasks', 'expenses', 'payrolls'];
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = {};

  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token.startsWith('--')) continue;

    const [rawKey, inlineValue] = token.slice(2).split('=');
    const key = rawKey.trim();

    if (inlineValue !== undefined) {
      options[key] = inlineValue;
      continue;
    }

    const next = rest[i + 1];
    if (!next || next.startsWith('--')) {
      options[key] = true;
      continue;
    }

    options[key] = next;
    i += 1;
  }

  return { command, options };
}

function ensureServiceAccountPath() {
  const explicitPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const fallbackPath = path.resolve(process.cwd(), 'serviceAccountKey.json');
  const serviceAccountPath = explicitPath ? path.resolve(process.cwd(), explicitPath) : fallbackPath;

  if (!fs.existsSync(serviceAccountPath)) {
    throw new Error(
      `Service account key not found. Expected ${serviceAccountPath}. ` +
      'Set FIREBASE_SERVICE_ACCOUNT_PATH or place serviceAccountKey.json in the project root.'
    );
  }

  return serviceAccountPath;
}

function initializeFirestore() {
  const serviceAccountPath = ensureServiceAccountPath();
  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: DEFAULT_PROJECT_ID || serviceAccount.project_id
    });
  }

  return admin.firestore();
}

function resolveCollections(rawCollections, allowProtected = false) {
  const collections = rawCollections
    ? rawCollections.split(',').map((item) => item.trim()).filter(Boolean)
    : [...DEFAULT_COLLECTIONS];

  const protectedRequested = collections.filter((name) => PROTECTED_COLLECTIONS.includes(name));
  if (!allowProtected && protectedRequested.length > 0) {
    throw new Error(
      `Protected collections requested: ${protectedRequested.join(', ')}. ` +
      'This script will not touch them unless you pass --allow-protected.'
    );
  }

  return collections;
}

function ensureWriteEnabled(options, command) {
  const isDryRun = Boolean(options['dry-run']);
  if (isDryRun) return;

  const confirmation = String(options.confirm || '').trim().toUpperCase();
  if (confirmation !== 'YES') {
    throw new Error(
      `Refusing to run "${command}" without confirmation. Re-run with --confirm YES or add --dry-run first.`
    );
  }
}

function makeOutputDir(baseDir) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.resolve(process.cwd(), baseDir || 'backups', `firestore-${timestamp}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function readCollection(db, collectionName) {
  const snapshot = await db.collection(collectionName).get();
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...serializeFirestore(doc.data())
  }));
}

function serializeFirestore(value) {
  if (value instanceof admin.firestore.Timestamp) {
    return { __timestamp: value.toDate().toISOString() };
  }

  if (value instanceof admin.firestore.GeoPoint) {
    return { __geoPoint: { latitude: value.latitude, longitude: value.longitude } };
  }

  if (Array.isArray(value)) {
    return value.map(serializeFirestore);
  }

  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, innerValue] of Object.entries(value)) {
      out[key] = serializeFirestore(innerValue);
    }
    return out;
  }

  return value;
}

function deserializeImportValue(value) {
  if (Array.isArray(value)) {
    return value.map(deserializeImportValue);
  }

  if (value && typeof value === 'object') {
    if (Object.prototype.hasOwnProperty.call(value, '__timestamp')) {
      return admin.firestore.Timestamp.fromDate(new Date(value.__timestamp));
    }

    if (Object.prototype.hasOwnProperty.call(value, '__geoPoint')) {
      return new admin.firestore.GeoPoint(value.__geoPoint.latitude, value.__geoPoint.longitude);
    }

    const out = {};
    for (const [key, innerValue] of Object.entries(value)) {
      if (innerValue === undefined) continue;
      out[key] = deserializeImportValue(innerValue);
    }
    return out;
  }

  if (typeof value === 'string' && ISO_DATE_PATTERN.test(value)) {
    return new Date(value);
  }

  return value;
}

async function backupCollections(db, collections, outputDir) {
  for (const collectionName of collections) {
    const documents = await readCollection(db, collectionName);
    const filePath = path.join(outputDir, `${collectionName}.json`);
    fs.writeFileSync(filePath, `${JSON.stringify(documents, null, 2)}\n`, 'utf8');
    console.log(`Backed up ${documents.length} docs from ${collectionName} -> ${filePath}`);
  }
}

async function deleteCollectionDocuments(db, collectionName, dryRun) {
  const snapshot = await db.collection(collectionName).get();

  if (snapshot.empty) {
    console.log(`${collectionName}: 0 docs`);
    return 0;
  }

  console.log(`${collectionName}: ${snapshot.size} docs${dryRun ? ' (dry run)' : ''}`);

  if (dryRun) return snapshot.size;

  let batch = db.batch();
  let opCount = 0;
  let deleted = 0;

  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
    opCount += 1;
    deleted += 1;

    if (opCount === 400) {
      await batch.commit();
      batch = db.batch();
      opCount = 0;
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  return deleted;
}

function loadImportPayload(filePath) {
  const absolutePath = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Import file not found: ${absolutePath}`);
  }

  const payload = JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
  if (!payload || typeof payload !== 'object') {
    throw new Error('Import file must be a JSON object.');
  }

  return { absolutePath, payload };
}

function validateImportPayload(payload, collections) {
  for (const collectionName of collections) {
    if (!IMPORTABLE_COLLECTIONS.includes(collectionName)) {
      throw new Error(`Collection "${collectionName}" is not supported for import.`);
    }

    const docs = payload[collectionName];
    if (docs === undefined) continue;
    if (!Array.isArray(docs)) {
      throw new Error(`Import payload field "${collectionName}" must be an array.`);
    }

    for (const doc of docs) {
      if (!doc || typeof doc !== 'object') {
        throw new Error(`Every document in "${collectionName}" must be an object.`);
      }
      if (!doc.id || typeof doc.id !== 'string') {
        throw new Error(`Every document in "${collectionName}" must include a string id.`);
      }
    }
  }

  if (payload.branches && Array.isArray(payload.branches)) {
    for (const branch of payload.branches) {
      if (!branch.name) {
        throw new Error(`Branch "${branch.id}" is missing a name.`);
      }
    }
  }

  const branchIds = new Set((payload.branches || []).map((branch) => branch.id));
  if (branchIds.size > 0) {
    const missingBranchRefs = [];
    for (const collectionName of ['products', 'publicProducts', 'customers', 'sales', 'inventoryLogs']) {
      const docs = payload[collectionName] || [];
      for (const doc of docs) {
        if (doc.branchId && !branchIds.has(doc.branchId)) {
          missingBranchRefs.push(`${collectionName}/${doc.id} -> ${doc.branchId}`);
        }
      }
    }

    if (missingBranchRefs.length > 0) {
      throw new Error(
        'Import payload references unknown branches:\n' +
        missingBranchRefs.slice(0, 20).map((item) => `- ${item}`).join('\n')
      );
    }
  }
}

async function importCollections(db, payload, collections, dryRun) {
  for (const collectionName of collections) {
    const docs = payload[collectionName];
    if (!Array.isArray(docs)) {
      console.log(`${collectionName}: skipped (not present in import file)`);
      continue;
    }

    console.log(`${collectionName}: ${docs.length} docs${dryRun ? ' (dry run)' : ''}`);
    if (dryRun) continue;

    let batch = db.batch();
    let opCount = 0;

    for (const rawDoc of docs) {
      const { id, ...data } = deserializeImportValue(rawDoc);
      batch.set(db.collection(collectionName).doc(id), data, { merge: false });
      opCount += 1;

      if (opCount === 400) {
        await batch.commit();
        batch = db.batch();
        opCount = 0;
      }
    }

    if (opCount > 0) {
      await batch.commit();
    }
  }
}

function printUsage() {
  console.log(`
Usage:
  node scripts/manage-firestore-data.mjs backup [--collections branches,products,publicProducts,customers,sales,inventoryLogs] [--out backups]
  node scripts/manage-firestore-data.mjs reset [--collections ...] [--dry-run] [--backup-dir backups] --confirm YES
  node scripts/manage-firestore-data.mjs import --file data/real-data.json [--collections ...] [--wipe-first] [--backup-dir backups] [--dry-run] --confirm YES

Safety:
  - Protected collections are blocked by default: ${PROTECTED_COLLECTIONS.join(', ')}
  - Firebase Auth users are never touched by this script
  - Use --dry-run first to see counts without writing anything
  `);
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));

  if (!command || ['help', '--help', '-h'].includes(command)) {
    printUsage();
    return;
  }

  const db = initializeFirestore();
  const allowProtected = Boolean(options['allow-protected']);
  const collections = resolveCollections(options.collections, allowProtected);
  const dryRun = Boolean(options['dry-run']);

  if (command === 'backup') {
    const outputDir = makeOutputDir(options.out || 'backups');
    await backupCollections(db, collections, outputDir);
    console.log(`Backup complete for ${collections.length} collection(s).`);
    return;
  }

  if (command === 'reset') {
    ensureWriteEnabled(options, command);

    const backupDir = makeOutputDir(options['backup-dir'] || 'backups');
    await backupCollections(db, collections, backupDir);

    let deleted = 0;
    for (const collectionName of collections) {
      deleted += await deleteCollectionDocuments(db, collectionName, dryRun);
    }

    console.log(`${dryRun ? 'Dry run complete' : 'Reset complete'}: ${deleted} document(s) targeted.`);
    return;
  }

  if (command === 'import') {
    ensureWriteEnabled(options, command);

    if (!options.file) {
      throw new Error('Import requires --file <path>.');
    }

    const { absolutePath, payload } = loadImportPayload(options.file);
    validateImportPayload(payload, collections);

    const backupDir = makeOutputDir(options['backup-dir'] || 'backups');
    await backupCollections(db, collections, backupDir);

    if (options['wipe-first']) {
      for (const collectionName of collections) {
        await deleteCollectionDocuments(db, collectionName, dryRun);
      }
    }

    await importCollections(db, payload, collections, dryRun);
    console.log(`${dryRun ? 'Dry run complete' : 'Import complete'} from ${absolutePath}`);
    return;
  }

  throw new Error(`Unknown command "${command}".`);
}

main().catch((error) => {
  console.error(`\nFirestore data manager failed: ${error.message}`);
  process.exitCode = 1;
});
