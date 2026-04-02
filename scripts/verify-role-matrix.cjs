const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..');

function loadTsModule(modulePath) {
  const source = fs.readFileSync(modulePath, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true
    },
    fileName: modulePath
  }).outputText;

  const loadedModule = { exports: {} };
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', compiled);
  fn(require, loadedModule, loadedModule.exports, modulePath, path.dirname(modulePath));
  return loadedModule.exports;
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, received ${actual}`);
  }
}

function checkPattern(filePath, pattern, description) {
  const source = fs.readFileSync(filePath, 'utf8');
  const matched = pattern.test(source);
  return {
    type: 'ui',
    name: description,
    ok: matched,
    details: matched ? 'pattern matched' : `missing pattern ${pattern}`
  };
}

function formatStatus(ok) {
  return ok ? 'PASS' : 'FAIL';
}

function main() {
  const securityPath = path.join(repoRoot, 'functions', 'src', 'security.ts');
  const { hasAdminPrivileges, hasBusinessPrivileges, isSuperAdmin, canManageUserRole } = loadTsModule(securityPath);

  const roleTokens = {
    'public': undefined,
    'customer': { role: 'customer' },
    'staff': { role: 'staff', staff: true },
    'manager': { role: 'manager', manager: true, staff: true, branchScopeType: 'branch', branchId: 'MAIN' },
    'business-owner': { role: 'business-owner', owner: true, staff: true },
    'admin': { role: 'admin', admin: true, staff: true, manager: true },
    'super-admin': { role: 'super-admin', superAdmin: true, admin: true, staff: true, manager: true }
  };

  const backendChecks = [];

  for (const [role, token] of Object.entries(roleTokens)) {
    try {
      const expectedAdmin = role === 'admin' || role === 'super-admin';
      const expectedBusiness = role === 'business-owner' || role === 'admin' || role === 'super-admin';
      const expectedSuper = role === 'super-admin';

      assertEqual(hasAdminPrivileges(token), expectedAdmin, `${role} admin privilege`);
      assertEqual(hasBusinessPrivileges(token), expectedBusiness, `${role} business privilege`);
      assertEqual(isSuperAdmin(token), expectedSuper, `${role} super-admin privilege`);

      backendChecks.push({
        type: 'backend',
        name: `${role} privilege shape`,
        ok: true,
        details: `admin=${expectedAdmin} business=${expectedBusiness} super=${expectedSuper}`
      });
    } catch (error) {
      backendChecks.push({
        type: 'backend',
        name: `${role} privilege shape`,
        ok: false,
        details: error instanceof Error ? error.message : String(error)
      });
    }
  }

  const hierarchyExpectations = [
    ['super-admin', 'super-admin', true],
    ['super-admin', 'admin', true],
    ['admin', 'super-admin', false],
    ['admin', 'admin', true],
    ['admin', 'manager', true],
    ['admin', 'business-owner', true],
    ['business-owner', 'staff', true],
    ['business-owner', 'manager', false],
    ['business-owner', 'customer', false],
    ['manager', 'staff', false],
    ['staff', 'staff', false],
    ['customer', 'customer', false],
    ['public', 'staff', false]
  ];

  for (const [actorRole, targetRole, expected] of hierarchyExpectations) {
    try {
      const actual = canManageUserRole(roleTokens[actorRole], targetRole);
      assertEqual(actual, expected, `${actorRole} managing ${targetRole}`);
      backendChecks.push({
        type: 'backend',
        name: `${actorRole} -> ${targetRole}`,
        ok: true,
        details: `canManage=${expected}`
      });
    } catch (error) {
      backendChecks.push({
        type: 'backend',
        name: `${actorRole} -> ${targetRole}`,
        ok: false,
        details: error instanceof Error ? error.message : String(error)
      });
    }
  }

  const uiChecks = [
    checkPattern(
      path.join(repoRoot, 'components', 'Sidebar.tsx'),
      /const canAccessAdminTools = userRole === 'super-admin' \|\| userRole === 'admin';/,
      'Sidebar keeps Settings and admin tools limited to admin/super-admin'
    ),
    checkPattern(
      path.join(repoRoot, 'components', 'Settings.tsx'),
      /const canAccessSettings = userRole === 'super-admin' \|\| userRole === 'admin';/,
      'Settings screen restricts access to admin/super-admin'
    ),
    checkPattern(
      path.join(repoRoot, 'components', 'CustomerManagement.tsx'),
      /const canManage = currentUser\?\.role === 'super-admin' \|\| currentUser\?\.role === 'admin';/,
      'Customer portal moderation is admin-only'
    ),
    checkPattern(
      path.join(repoRoot, 'components', 'financials', 'FinancialAdvancedViews.tsx'),
      /currentUser\?\.role === 'business-owner'/,
      'Expense approvals include business-owner visibility'
    ),
    checkPattern(
      path.join(repoRoot, 'components', 'StockControl.tsx'),
      /const canAccessStockControl = currentUser\?\.role === 'super-admin' \|\| currentUser\?\.role === 'admin';/,
      'Stock control blocks non-admin direct access'
    ),
    checkPattern(
      path.join(repoRoot, 'components', 'Chat.tsx'),
      /return role === 'super-admin' \|\| role === 'admin';/,
      'Unified chat is admin-only'
    ),
    checkPattern(
      path.join(repoRoot, 'components', 'SystemLogs.tsx'),
      /currentUser\?\.role !== 'admin' && currentUser\?\.role !== 'super-admin'/,
      'System logs are admin-only'
    )
  ];

  const allChecks = [...backendChecks, ...uiChecks];
  const failures = allChecks.filter((check) => !check.ok);
  const timestamp = new Date().toISOString();

  const lines = [
    '# Role Verification Matrix',
    '',
    `Generated: ${timestamp}`,
    '',
    '## Backend Checks',
    ...backendChecks.map((check) => `- ${formatStatus(check.ok)} ${check.name}: ${check.details}`),
    '',
    '## UI Guard Checks',
    ...uiChecks.map((check) => `- ${formatStatus(check.ok)} ${check.name}: ${check.details}`),
    '',
    `Overall: ${failures.length === 0 ? 'PASS' : 'FAIL'}`
  ];

  const outputPath = path.join(repoRoot, 'ROLE_TEST_MATRIX_2026-03-21.md');
  fs.writeFileSync(outputPath, `${lines.join('\n')}\n`, 'utf8');

  console.log(lines.join('\n'));
  console.log(`\nWrote matrix report to ${outputPath}`);

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main();




