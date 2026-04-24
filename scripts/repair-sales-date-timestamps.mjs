import fs from 'fs';
import path from 'path';
import process from 'process';
import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '';

function parseArgs(argv) {
  const [command = 'audit', ...rest] = argv;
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

function getReplacementTimestamp(value) {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  if (typeof value.toDate === 'function') {
    return undefined;
  }

  const seconds = Number(value.seconds);
  const nanoseconds = Number(value.nanoseconds || 0);
  if (!Number.isFinite(seconds) || !Number.isFinite(nanoseconds)) {
    return undefined;
  }

  return admin.firestore.Timestamp.fromMillis((seconds * 1000) + Math.floor(nanoseconds / 1e6));
}

async function auditSales(db) {
  const snapshot = await db.collection('sales').get();
  const findings = [];

  for (const doc of snapshot.docs) {
    const data = doc.data() || {};
    const replacementTimestamp = getReplacementTimestamp(data.date);
    if (!replacementTimestamp) {
      continue;
    }

    findings.push({
      saleId: doc.id,
      branchId: data.branchId || null,
      oldDate: data.date,
      newDateIso: replacementTimestamp.toDate().toISOString()
    });
  }

  console.log(`Scanned ${snapshot.size} sales documents.`);
  console.log(`Found ${findings.length} sales document(s) with serialized timestamp objects.`);

  for (const finding of findings.slice(0, 50)) {
    console.log(`- ${finding.saleId}: ${finding.newDateIso} (branch ${finding.branchId || 'n/a'})`);
  }

  if (findings.length > 50) {
    console.log(`...and ${findings.length - 50} more`);
  }

  return findings;
}

async function fixSales(db, findings, dryRun) {
  if (findings.length === 0) {
    console.log('No sales need timestamp repair.');
    return;
  }

  console.log(`${dryRun ? 'Would repair' : 'Repairing'} ${findings.length} sales document(s).`);
  if (dryRun) {
    return;
  }

  let batch = db.batch();
  let opCount = 0;

  for (const finding of findings) {
    const replacementTimestamp = getReplacementTimestamp(finding.oldDate);
    if (!replacementTimestamp) continue;

    batch.update(db.collection('sales').doc(finding.saleId), {
      date: replacementTimestamp
    });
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

  console.log(`Updated ${findings.length} sales document(s).`);
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));
  if (command !== 'audit' && command !== 'fix') {
    throw new Error('Usage: node scripts/repair-sales-date-timestamps.mjs [audit|fix] [--dry-run] [--confirm YES]');
  }

  const dryRun = Boolean(options['dry-run']);
  if (command === 'fix' && !dryRun) {
    const confirmation = String(options.confirm || '').trim().toUpperCase();
    if (confirmation !== 'YES') {
      throw new Error('Refusing to modify Firestore without --confirm YES.');
    }
  }

  const db = initializeFirestore();
  const findings = await auditSales(db);

  if (command === 'fix') {
    await fixSales(db, findings, dryRun);
  }
}

main().catch((error) => {
  console.error(`\nSales date repair failed: ${error.message}`);
  process.exitCode = 1;
});
