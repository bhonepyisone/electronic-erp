import fs from 'fs';
import path from 'path';
import process from 'process';
import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '';
const INVALID_BRANCH_IDS = new Set(['', 'all']);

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

function normalizeBranchId(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || INVALID_BRANCH_IDS.has(trimmed)) return undefined;
  return trimmed;
}

async function buildInventoryLogBranchIndex(db) {
  const snapshot = await db.collection('inventoryLogs').get();
  const branchIdsBySaleId = new Map();

  for (const doc of snapshot.docs) {
    const data = doc.data() || {};
    const notes = typeof data.notes === 'string' ? data.notes : '';
    const match = notes.match(/\b(?:Sale|Return)\s+([A-Za-z0-9_-]+)\b/);
    const branchId = normalizeBranchId(data.branchId);

    if (!match || !branchId) {
      continue;
    }

    const saleId = match[1];
    if (!branchIdsBySaleId.has(saleId)) {
      branchIdsBySaleId.set(saleId, new Set());
    }
    branchIdsBySaleId.get(saleId).add(branchId);
  }

  return branchIdsBySaleId;
}

async function auditSales(db) {
  const [salesSnapshot, branchIdsBySaleId] = await Promise.all([
    db.collection('sales').get(),
    buildInventoryLogBranchIndex(db)
  ]);

  const findings = [];

  for (const doc of salesSnapshot.docs) {
    const data = doc.data() || {};
    const currentBranchId = normalizeBranchId(data.branchId);
    if (currentBranchId) {
      continue;
    }

    const inferredBranchIds = Array.from(branchIdsBySaleId.get(doc.id) || []);
    const resolvedBranchId = inferredBranchIds.length === 1 ? inferredBranchIds[0] : undefined;

    findings.push({
      saleId: doc.id,
      currentBranchId: typeof data.branchId === 'string' ? data.branchId : data.branchId ?? null,
      inferredBranchIds,
      resolvedBranchId,
      customerName: data.customerName || null,
      totalAmount: data.totalAmount ?? null
    });
  }

  console.log(`Scanned ${salesSnapshot.size} sales documents.`);
  console.log(`Found ${findings.length} sales document(s) with missing or invalid branchId.`);

  if (findings.length === 0) {
    return findings;
  }

  const repairable = findings.filter((finding) => finding.resolvedBranchId);
  const ambiguous = findings.filter((finding) => !finding.resolvedBranchId);

  console.log(`Repairable from inventory logs: ${repairable.length}`);
  console.log(`Ambiguous/unresolved: ${ambiguous.length}`);

  for (const finding of findings.slice(0, 50)) {
    console.log(
      `- ${finding.saleId}: current=${JSON.stringify(finding.currentBranchId)}, ` +
      `inferred=${finding.inferredBranchIds.join(',') || 'none'}, ` +
      `resolved=${finding.resolvedBranchId || 'unresolved'}`
    );
  }

  if (findings.length > 50) {
    console.log(`...and ${findings.length - 50} more`);
  }

  return findings;
}

async function fixSales(db, findings, dryRun) {
  const repairable = findings.filter((finding) => finding.resolvedBranchId);
  if (repairable.length === 0) {
    console.log('No repairable sales were found.');
    return;
  }

  console.log(`${dryRun ? 'Would repair' : 'Repairing'} ${repairable.length} sale document(s).`);
  if (dryRun) {
    return;
  }

  let batch = db.batch();
  let opCount = 0;

  for (const finding of repairable) {
    const ref = db.collection('sales').doc(finding.saleId);
    batch.update(ref, { branchId: finding.resolvedBranchId });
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

  console.log(`Updated ${repairable.length} sale document(s).`);
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));
  if (command !== 'audit' && command !== 'fix') {
    throw new Error('Usage: node scripts/repair-sales-branch-id.mjs [audit|fix] [--dry-run] [--confirm YES]');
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
  console.error(`\nSales branch repair failed: ${error.message}`);
  process.exitCode = 1;
});
