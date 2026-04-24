import fs from 'fs';
import path from 'path';
import process from 'process';
import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '';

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

function extractSaleIdFromNotes(notes) {
  if (typeof notes !== 'string') return undefined;
  const match = notes.match(/\b(?:Sale|Return)\s+([A-Za-z0-9_-]+)\b/);
  return match ? match[1] : undefined;
}

async function main() {
  const db = initializeFirestore();
  const [salesSnapshot, logsSnapshot] = await Promise.all([
    db.collection('sales').get(),
    db.collection('inventoryLogs').orderBy('date', 'desc').limit(200).get()
  ]);

  const salesById = new Map();
  for (const doc of salesSnapshot.docs) {
    salesById.set(doc.id, doc.data() || {});
  }

  const orphanedLogs = [];
  const matchedRecentSales = [];

  for (const doc of logsSnapshot.docs) {
    const data = doc.data() || {};
    const saleId = extractSaleIdFromNotes(data.notes);
    if (!saleId) continue;

    const branchId = typeof data.branchId === 'string' ? data.branchId : null;
    const date = data.date?.toDate?.()?.toISOString?.() || null;

    if (!salesById.has(saleId)) {
      orphanedLogs.push({
        logId: doc.id,
        saleId,
        branchId,
        variantId: data.variantId || null,
        productId: data.productId || null,
        type: data.type || null,
        date
      });
      continue;
    }

    matchedRecentSales.push({
      saleId,
      saleBranchId: salesById.get(saleId)?.branchId ?? null,
      logBranchId: branchId,
      date
    });
  }

  console.log(`Sales docs: ${salesSnapshot.size}`);
  console.log(`Recent inventory logs scanned: ${logsSnapshot.size}`);
  console.log(`Orphaned sale/return inventory logs without a sales doc: ${orphanedLogs.length}`);

  if (orphanedLogs.length > 0) {
    console.log('\nRecent orphaned inventory logs:');
    for (const row of orphanedLogs.slice(0, 50)) {
      console.log(JSON.stringify(row));
    }
  }

  if (matchedRecentSales.length > 0) {
    console.log('\nRecent matched sale/log pairs:');
    for (const row of matchedRecentSales.slice(0, 20)) {
      console.log(JSON.stringify(row));
    }
  }
}

main().catch((error) => {
  console.error(`\nSales integrity audit failed: ${error.message}`);
  process.exitCode = 1;
});
