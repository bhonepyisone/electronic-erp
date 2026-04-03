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

function normalizeBranchScope(role, rawBranchId, _rawBranchScopeType, rawBranchIds) {
  const branchId = typeof rawBranchId === 'string' && rawBranchId.trim() !== '' && rawBranchId !== 'all'
    ? rawBranchId
    : undefined;
  const branchIds = Array.isArray(rawBranchIds)
    ? rawBranchIds.filter((value) => typeof value === 'string' && value.trim() !== '' && value !== 'all')
    : [];

  if (role === 'staff' || role === 'manager') {
    const effectiveBranchId = branchId || branchIds[0];
    return {
      branchId: effectiveBranchId,
      branchIds: effectiveBranchId ? [effectiveBranchId] : [],
      branchScopeType: effectiveBranchId ? 'branch' : undefined
    };
  }

  if (role === 'customer') {
    return {
      branchId: undefined,
      branchIds: [],
      branchScopeType: undefined
    };
  }

  return {
    branchId: undefined,
    branchIds: [],
    branchScopeType: 'global'
  };
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
}

function compareUserScope(userId, userData) {
  const normalized = normalizeBranchScope(
    userData?.role,
    userData?.branchId,
    userData?.branchScopeType,
    userData?.branchIds
  );

  const currentBranchId = typeof userData?.branchId === 'string' && userData.branchId.trim() !== ''
    ? userData.branchId
    : undefined;
  const currentBranchIds = Array.isArray(userData?.branchIds)
    ? userData.branchIds.filter((value) => typeof value === 'string' && value.trim() !== '')
    : [];
  const currentBranchScopeType = userData?.branchScopeType === 'global' || userData?.branchScopeType === 'branch'
    ? userData.branchScopeType
    : undefined;

  const changes = [];
  if (currentBranchId !== normalized.branchId) {
    changes.push(`branchId: ${JSON.stringify(currentBranchId)} -> ${JSON.stringify(normalized.branchId)}`);
  }
  if (!arraysEqual(currentBranchIds, normalized.branchIds)) {
    changes.push(`branchIds: ${JSON.stringify(currentBranchIds)} -> ${JSON.stringify(normalized.branchIds)}`);
  }
  if (currentBranchScopeType !== normalized.branchScopeType) {
    changes.push(`branchScopeType: ${JSON.stringify(currentBranchScopeType)} -> ${JSON.stringify(normalized.branchScopeType)}`);
  }

  return {
    userId,
    role: typeof userData?.role === 'string' ? userData.role : '',
    changes,
    normalized
  };
}

async function auditUsers(db) {
  const snapshot = await db.collection('users').get();
  const findings = snapshot.docs
    .map((doc) => compareUserScope(doc.id, doc.data()))
    .filter((item) => item.changes.length > 0);

  console.log(`Scanned ${snapshot.size} user documents.`);

  if (findings.length === 0) {
    console.log('All user documents already have normalized branch scope fields.');
    return findings;
  }

  console.log(`Found ${findings.length} user document(s) needing normalization:\n`);
  for (const finding of findings) {
    console.log(`- ${finding.userId} (${finding.role || 'unknown-role'})`);
    for (const change of finding.changes) {
      console.log(`  ${change}`);
    }
  }

  return findings;
}

async function fixUsers(db, findings) {
  let batch = db.batch();
  let opCount = 0;
  let updated = 0;

  for (const finding of findings) {
    const ref = db.collection('users').doc(finding.userId);
    batch.update(ref, {
      branchId: finding.normalized.branchId ?? admin.firestore.FieldValue.delete(),
      branchIds: finding.normalized.branchIds,
      branchScopeType: finding.normalized.branchScopeType ?? admin.firestore.FieldValue.delete()
    });
    opCount += 1;
    updated += 1;

    if (opCount === 400) {
      await batch.commit();
      batch = db.batch();
      opCount = 0;
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  console.log(`Normalized ${updated} user document(s).`);
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));
  if (command !== 'audit' && command !== 'fix') {
    throw new Error('Usage: node scripts/audit-user-branch-scope.mjs [audit|fix] [--confirm YES]');
  }

  if (command === 'fix') {
    const confirmation = String(options.confirm || '').trim().toUpperCase();
    if (confirmation !== 'YES') {
      throw new Error('Refusing to modify Firestore without --confirm YES.');
    }
  }

  const db = initializeFirestore();
  const findings = await auditUsers(db);

  if (command === 'fix' && findings.length > 0) {
    await fixUsers(db, findings);
  }
}

main().catch((error) => {
  console.error(`\nUser branch scope audit failed: ${error.message}`);
  process.exitCode = 1;
});
