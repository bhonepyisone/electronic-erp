# Deploy Readiness Report

Date: 2026-03-24
Workspace: `C:\code\jm505-laptop-parts-erp`

## Scope of this pass

This pass focused on the access-control and branch-scope issues identified during the review:

- implicit "all branches" behavior from missing branch claims
- mismatch between UI branch state and actual user branch scope
- weak branch enforcement in Firestore rules for branch-sensitive entities
- user/claim model relying on `branchId` presence instead of explicit scope
- self-service profile updates being able to touch branch-scope fields
- branch deletion without dependency checks

## What was fixed

### 1. Explicit branch scope added to the user model

Files:

- `C:\code\jm505-laptop-parts-erp\types.ts`
- `C:\code\jm505-laptop-parts-erp\functions\src\index.ts`
- `C:\code\jm505-laptop-parts-erp\components\UserFormModal.tsx`
- `C:\code\jm505-laptop-parts-erp\hooks\useAppStore.ts`

Changes:

- added `BranchScopeType = 'global' | 'branch'`
- added `branchScopeType?: BranchScopeType`
- added `branchIds?: string[]`
- normalized user creation and update flows to use explicit scope
- normalized custom claim generation to emit `branchScopeType` and `branchIds`

Why this matters:

- "all branches" is now an explicit scope instead of being inferred from a missing `branchId`
- branch-scoped users and global users are easier to reason about and safer to validate

### 2. Staff branch session alignment fixed

File:

- `C:\code\jm505-laptop-parts-erp\components\ERPWrapper.tsx`

Changes:

- added `getInitialBranchIdForUser(user)`
- staff now initialize into their assigned branch
- non-staff internal roles initialize into `all`
- fallback claim-derived users no longer get a fake branch unless they are `staff`

Why this matters:

- prevents staff from accidentally operating in the wrong branch because the client store defaulted to `MAIN`

### 3. Sales branch filtering restored

File:

- `C:\code\jm505-laptop-parts-erp\components\ERPWrapper.tsx`

Changes:

- restored `subscribeToSales(..., currentBranchId)` instead of the debug bypass

Why this matters:

- branch-specific sales views now respect the selected branch again in the client layer

### 4. Firestore branch enforcement tightened

File:

- `C:\code\jm505-laptop-parts-erp\firestore.rules`

Changes:

- added `getUserData()`
- added `hasGlobalScope()`
- added `hasBranchAccess(branchId)`
- refactored `isBranchStaff(branchId)` to use explicit branch/global access
- removed the dangerous null-branch pass-through behavior

Collections updated to use explicit branch access:

- `preOrders`
- `preOrders/{orderId}/payments`
- `purchaseOrders`
- `tasks`
- `layawayOrders`
- `giftCards`
- `appointments`
- `sales`
- `inventoryLogs`
- `expenses`
- branch-sensitive history / notifications / chat paths

Why this matters:

- branch-sensitive operational entities now have backend branch checks, not only UI filtering

### 5. Self-service profile writes were tightened

File:

- `C:\code\jm505-laptop-parts-erp\firestore.rules`

Changes:

- users can no longer change these fields through their own profile update path:
  - `role`
  - `admin`
  - `branchId`
  - `branchScopeType`
  - `branchIds`

Why this matters:

- closes a privilege/scope escalation path through profile edits

### 6. Branch deletion safety checks added

File:

- `C:\code\jm505-laptop-parts-erp\hooks\storeSettingsAdminActions.ts`

Changes:

- blocked deletion of `MAIN`
- added dependency checks before deleting a branch
- deletion is now blocked if the branch is still referenced by:
  - `users`
  - `sales`
  - `tasks`
  - `preOrders`
  - `appointments`
  - `expenses`
  - `inventoryLogs`

Why this matters:

- prevents orphaned branch references and broken operational data

### 7. Branch helper coverage added in Functions tests

Files:

- `C:\code\jm505-laptop-parts-erp\functions\src\security.ts`
- `C:\code\jm505-laptop-parts-erp\functions\src\security.test.ts`

Changes:

- added helpers:
  - `getBranchScopeType`
  - `hasGlobalScope`
  - `getAllowedBranchIds`
  - `canAccessBranch`
- added test cases covering those helpers

Why this matters:

- creates a clear access model in code and adds regression protection at the unit-test layer

## Proof

### File evidence

- `C:\code\jm505-laptop-parts-erp\types.ts`
  - lines defining `BranchScopeType`, `branchScopeType`, `branchIds`
- `C:\code\jm505-laptop-parts-erp\components\ERPWrapper.tsx`
  - `getInitialBranchIdForUser`
  - branch-aware auth bootstrap
  - `subscribeToSales` using selected branch
- `C:\code\jm505-laptop-parts-erp\components\UserFormModal.tsx`
  - `normalizeBranchScopeForRole`
  - explicit global vs branch-scoped user normalization
- `C:\code\jm505-laptop-parts-erp\functions\src\index.ts`
  - `normalizeBranchScopeForRole`
  - `buildClaimsFromRole`
  - updated create/update/sync claim flows
- `C:\code\jm505-laptop-parts-erp\functions\src\security.ts`
  - explicit branch access helpers
- `C:\code\jm505-laptop-parts-erp\functions\src\security.test.ts`
  - branch access helper tests
- `C:\code\jm505-laptop-parts-erp\firestore.rules`
  - `getUserData`
  - `hasGlobalScope`
  - `hasBranchAccess`
  - branch checks on branch-sensitive collections
- `C:\code\jm505-laptop-parts-erp\hooks\storeSettingsAdminActions.ts`
  - branch delete dependency blocking

### Verification commands run

1. Frontend production build

Command:

```powershell
node .\node_modules\vite\bin\vite.js build
```

Result:

- passed
- Vite built the app successfully

2. Functions TypeScript compile

Command:

```powershell
node .\node_modules\typescript\bin\tsc
```

Run in:

```text
C:\code\jm505-laptop-parts-erp\functions
```

Result:

- passed
- functions TypeScript compiled successfully

## Residual risk / not yet proven

These items are important to call out honestly before deployment:

1. Firestore emulator rules tests were not run in this environment.

- The rules changes were validated by code review and successful app/functions builds.
- I did not get end-to-end rules evaluation proof from the emulator here.

2. Functions unit tests were updated but not executed in this environment.

- Test code was added and compiled.
- Prior attempts to run the compiled test suite hit an environment-level `spawn EPERM` failure, so runtime pass/fail proof is still missing.

3. The legacy `manager` concept still exists.

- It is still present in the permission model.
- The biggest branch-scope issues were fixed without removing it, but the model is not fully simplified yet.

4. Some collections remain intentionally broad.

- The branch-sensitive operational entities were prioritized.
- Not every collection was converted to stricter branch scoping.

## Deploy recommendation

Status: `Ready for controlled deploy`, with one caution.

What is ready:

- frontend compiles
- functions compile
- explicit branch scope model is in place
- major branch-sensitive rules are tightened
- branch deletion is safer

What I recommend before or immediately after deploy:

1. deploy Functions
2. deploy Firestore rules
3. run a small manual validation matrix in production or staging:
   - staff in assigned branch can read/write own branch records
   - staff cannot access another branch's sales/tasks/expenses
   - admin can access global views
   - business-owner behaves according to intended global scope
   - self-profile edit cannot change role or branch scope
   - deleting a referenced branch is blocked

## Bottom line

The highest-risk issues we identified before deployment have been addressed locally:

- null-branch access loophole
- branch/session mismatch for staff
- debug-bypassed sales branch filtering
- implicit global scope from missing branch data
- branch-sensitive entity rules relying too much on UI filtering
- unsafe branch deletion

The remaining gap is proof depth, not implementation completeness:

- build proof exists
- compile proof exists
- emulator/runtime security proof still needs to be run in a fuller Firebase test environment
