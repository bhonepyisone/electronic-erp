# Role, Rules, and Permission Report

Date: 2026-03-21
Workspace: `C:\code\jm505-laptop-parts-erp`

## Scope Reviewed

- Firestore security rules: `firestore.rules`
- Cloud Functions role/claim logic: `functions/src/index.ts`, `functions/src/security.ts`
- ERP route and sidebar exposure: `components/ERPWrapper.tsx`, `components/Sidebar.tsx`
- User/role management UI: `components/UserManagement.tsx`, `components/UserFormModal.tsx`
- Customer/public flows: `components/PublicStore.tsx`, `components/CustomerPortal.tsx`, `components/Login.tsx`
- Module-level UI restrictions: `components/CRM.tsx`, `components/Inventory.tsx`, `components/Chat.tsx`, `components/Settings.tsx`, `components/AuditLog.tsx`

## Executive Summary

This system has 3 permission layers:

1. Cloud Functions custom claims
2. Firestore security rules
3. Frontend visibility and UI restrictions

Important result: these 3 layers do not fully match.

The biggest mismatch is that `business-owner`, `admin`, and `super-admin` are treated almost the same in backend claims and Firestore rules, even though the frontend tries to distinguish them.

## Remediation Status

The findings above were accurate at audit time, but this repo now has a first hardening pass implemented on 2026-03-21.

### Implemented in backend

- Cloud Function claim mapping now separates:
  - `super-admin`
  - `admin`
  - `business-owner`
  - `staff`
  - `customer`
- `business-owner` no longer receives full admin claims by default
- super-admin creation/escalation now requires an actual super-admin role path
- user creation, updates, and deletion now enforce role hierarchy
- Firestore rules were tightened so sensitive reads are no longer broadly available to all authenticated users
- finance-sensitive collections like bank accounts and reconciliations are now admin-limited for writes

Key references:

- `functions/src/security.ts`
- `functions/src/index.ts`
- `firestore.rules`

### Implemented in frontend

- auth fallback in ERP now derives the user role from token claims instead of defaulting missing users to generic staff access
- store-level claim checks now use the new role hierarchy instead of legacy `manager` assumptions
- user creation in the client now respects the same hierarchy as the backend
- business-owner keeps business-facing modules, but admin-only screens are now restricted in the UI:
  - `Settings` is admin/super-admin only
  - customer portal moderation is admin/super-admin only
  - stock control is admin/super-admin only even on direct access
- pending expense approvals are visible to `business-owner`, `admin`, and `super-admin`, matching the updated backend intent

Key references:

- `hooks/useAppStore.ts`
- `components/ERPWrapper.tsx`
- `components/Sidebar.tsx`
- `components/Settings.tsx`
- `components/CustomerManagement.tsx`
- `components/Financials.tsx`
- `components/StockControl.tsx`

### Remaining gaps

- some screen-level role text and capability descriptions still reflect the older model
- there is still no clean repo-wide lint/typecheck baseline, so verification is limited to targeted checks
- a full role-by-role test matrix has not yet been automated

## Effective Role Model

### Declared app roles

The app defines these roles in `types.ts`:

- `super-admin`
- `admin`
- `business-owner`
- `staff`
- `customer`

### Firestore helper roles

In `firestore.rules`, backend permissions are mostly reduced to:

- `isAdmin()`
- `isStaff()`
- `isManager()`

Relevant references:

- `firestore.rules:5`
- `firestore.rules:9`
- `firestore.rules:15`
- `firestore.rules:21`

### Cloud Function claim mapping

`buildClaimsFromRole()` maps roles like this:

- `super-admin` -> `admin: true`, `staff: true`, `manager: true`
- `admin` -> `admin: true`, `staff: true`, `manager: true`
- `business-owner` -> `admin: true`, `staff: true`, `manager: true`
- `staff` -> `staff: true`
- `customer` -> only `role: 'customer'`

Relevant references:

- `functions/src/index.ts:1110`
- `functions/src/index.ts:1114`
- `functions/src/index.ts:1115`
- `functions/src/index.ts:1116`
- `functions/src/index.ts:1118`
- `functions/src/index.ts:1119`
- `functions/src/index.ts:1120`
- `functions/src/index.ts:1123`
- `functions/src/index.ts:1240`

### What that means

Backend reality:

- `super-admin`, `admin`, and `business-owner` are effectively the same for Firestore access.
- `staff` is the only reduced internal role.
- `customer` is separate.
- `public` is unauthenticated access only.

## High-Risk Findings

### 1. `business-owner` has backend admin power

Although the UI presents `business-owner` as narrower than admin, the backend grants:

- `admin: true`
- `staff: true`
- `manager: true`

That means a business owner can perform nearly every Firestore action that says "admin only" or "manager only".

Evidence:

- `functions/src/index.ts:1114`
- `functions/src/index.ts:1115`
- `functions/src/index.ts:1116`
- `functions/src/index.ts:1118`
- `functions/src/index.ts:1119`
- `functions/src/index.ts:1120`
- `functions/src/security.ts:6`

### 2. `super-admin` is not meaningfully separated from `admin` in Firestore rules

`isSuperAdmin()` in rules returns true for:

- `request.auth.token.admin == true`
- Firestore role `super-admin`
- Firestore role `admin`

So admin is treated as super-admin by rules.

Evidence:

- `firestore.rules:9`

### 3. Admin/business-owner may be able to create super-admin users

The Cloud Function tries to protect super-admin creation, but it uses:

- `request.auth.token.role === 'super-admin' || (request.auth.token.admin && request.auth.token.manager)`

Because admin and business-owner both receive `admin: true` and `manager: true`, they may also satisfy this check.

Evidence:

- `functions/src/index.ts:510`
- `functions/src/index.ts:511`
- `functions/src/index.ts:513`
- `functions/src/index.ts:1118`
- `functions/src/index.ts:1119`
- `functions/src/index.ts:1120`

### 4. Many sensitive collections are readable by any authenticated user

The rules allow broad reads for authenticated users on:

- sales
- customers
- pre-orders
- purchase orders
- tasks
- layaway orders
- gift cards
- appointments
- bank accounts
- bank reconciliations
- expenses

This includes customers and financial data. The app often relies on UI or client-side filtering after the read.

Evidence:

- `firestore.rules:121`
- `firestore.rules:143`
- `firestore.rules:154`
- `firestore.rules:165`
- `firestore.rules:176`
- `firestore.rules:187`
- `firestore.rules:208`
- `firestore.rules:215`
- `firestore.rules:333`
- `firestore.rules:364`
- `firestore.rules:456`

## Public Access

Public means unauthenticated visitor.

### Public can do

- Read live inventory from `/inventory` when `live == true` or `isLive == true`
- Read and list `/publicProducts`
- Read live products from `/products/{productId}` if unauthenticated and product is live or `live` is missing
- List `/products` unauthenticated
- Browse the public storefront route `/`

Evidence:

- `firestore.rules:46`
- `firestore.rules:52`
- `firestore.rules:55`
- `firestore.rules:108`
- `firestore.rules:351`
- `components/PublicStore.tsx:242`
- `App.tsx:144`

### Public cannot do

- Write any public product or inventory data
- Add to cart unless logged in as customer
- Access ERP
- Access customer portal

Evidence:

- `firestore.rules:49`
- `firestore.rules:57`
- `components/PublicStore.tsx:93`
- `components/PublicStore.tsx:386`

## Customer Role

### Customer can do

- Log in and get redirected to portal
- Read own customer document
- Create own customer document during registration
- Update own customer document, except protected fields:
  - `role`
  - `status`
  - `loyaltyPoints`
  - `loyaltyTier`
  - `totalPurchases`
- Use customer portal
- Query own orders in portal UI by `customerId` and `customerEmail`
- Add to cart through callable function
- Remove/clear cart through callable functions
- Manage payment methods in the portal document

Evidence:

- `firestore.rules:364`
- `components/Login.tsx:39`
- `components/Login.tsx:40`
- `components/ERPWrapper.tsx:125`
- `components/ERPWrapper.tsx:126`
- `components/PublicStore.tsx:93`
- `components/PublicStore.tsx:106`
- `components/CustomerPortal.tsx:52`
- `components/CustomerPortal.tsx:83`
- `components/CustomerPortal.tsx:84`
- `components/CustomerPortal.tsx:90`
- `components/CustomerPortal.tsx:91`
- `functions/src/index.ts:1310`
- `functions/src/index.ts:1369`
- `functions/src/index.ts:1406`

### Customer cannot do

- Access ERP routes; they are redirected to `/portal`
- Change protected profile/business status fields directly
- Use ERP sidebar modules

Evidence:

- `components/ERPWrapper.tsx:125`
- `components/ERPWrapper.tsx:126`
- `firestore.rules:372`

### Customer data exposure concern

Even though customer self-service is intended, the rules also allow:

- Any authenticated user to read all customers
- Any authenticated user to list all customers
- Any authenticated user to read all sales

So customer privacy depends heavily on who else can authenticate.

Evidence:

- `firestore.rules:365`
- `firestore.rules:381`
- `firestore.rules:333`

## Staff Role

### Frontend visibility

Staff sees these sidebar modules:

- Dashboard
- Inventory
- POS
- Credit / Debt
- Track
- Aftersales
- Tasks

Staff does not get sidebar access to:

- CRM
- DM
- Unified Chat
- Stock Control
- Financials
- Tax Reporting
- HRM
- Audit Log
- User Management
- Settings

Evidence:

- `components/Sidebar.tsx:172`
- `components/Sidebar.tsx:174`
- `components/Sidebar.tsx:175`
- `components/Sidebar.tsx:176`
- `components/Sidebar.tsx:177`
- `components/Sidebar.tsx:178`
- `components/Sidebar.tsx:205`

### Backend data access

Staff can generally read:

- products
- sales
- customers
- users
- pre-orders
- purchase orders
- tasks
- layaway orders
- gift cards
- appointments
- notifications
- warehouse layouts
- pick lists
- history for branch
- settings/company

Staff can generally create/update:

- products create/update
- sales create/update before completion
- pre-orders create/update
- purchase orders create/update
- tasks create/update
- layaway orders create/update
- gift cards create/update
- appointments create/update
- inventory logs create
- warehouse layouts create/update/delete
- pick lists create/update/delete
- time entries create/update
- leave requests create/update

Staff cannot normally:

- delete products unless manager-equivalent
- delete most records unless manager-equivalent
- read offline transactions
- manage bank accounts/reconciliations
- manage training/skills/payroll/system logs/sync errors/marketplace settings

Evidence:

- `firestore.rules:108`
- `firestore.rules:121`
- `firestore.rules:143`
- `firestore.rules:154`
- `firestore.rules:165`
- `firestore.rules:176`
- `firestore.rules:187`
- `firestore.rules:198`
- `firestore.rules:223`
- `firestore.rules:250`
- `firestore.rules:257`
- `firestore.rules:333`
- `firestore.rules:364`
- `firestore.rules:399`
- `firestore.rules:494`
- `firestore.rules:509`

### Module-specific UI notes

- Inventory editing is allowed in UI for staff.
  - Evidence: `components/Inventory.tsx:1797`
- CRM editing is not allowed in UI for staff.
  - Evidence: `components/CRM.tsx:36`
- Audit log UI does branch filtering for staff/business-owner.
  - Evidence: `components/AuditLog.tsx:32`
- Unified Chat page is blocked in UI for staff.
  - Evidence: `components/Chat.tsx:32`
- But Firestore `chatMessages` rules allow staff branch access.
  - Evidence: `firestore.rules:387`

### Staff summary

- Operationally powerful
- Broad read access to business data
- Most sales/inventory/task workflows available
- Hidden from many admin screens by UI, not always by backend

## Business Owner Role

### Frontend visibility

Business owner gets sidebar access to:

- Dashboard
- Inventory
- POS
- Credit / Debt
- Track
- Aftersales
- CRM
- Financials
- HRM
- Tasks
- Audit Log
- User Management
- Settings
- Branch switching

Business owner does not get sidebar access to:

- DM
- Unified Chat
- Stock Control
- Tax Reporting
- Vozz settings tab

Evidence:

- `components/Sidebar.tsx:102`
- `components/Sidebar.tsx:181`
- `components/Sidebar.tsx:197`
- `components/Sidebar.tsx:203`
- `components/Sidebar.tsx:207`
- `components/Sidebar.tsx:210`
- `components/Sidebar.tsx:213`
- `components/Settings.tsx:441`

### User management limits in UI

Business owner can:

- Open User Management
- Add users
- Create only `staff`
- Manage only `staff`

Business owner cannot in UI:

- Create admin
- Create business-owner
- Create super-admin
- Manage admin/super-admin peers

Evidence:

- `components/UserManagement.tsx:29`
- `components/UserManagement.tsx:33`
- `components/UserFormModal.tsx:144`
- `components/UserFormModal.tsx:196`

### Backend reality

Backend gives business owner:

- `admin: true`
- `staff: true`
- `manager: true`

So business owner can perform nearly all admin-only Firestore operations, including:

- write `publicProducts`
- manage branches
- update/delete users under admin rules
- manage bank accounts
- manage reconciliations
- manage settings
- manage marketplace settings
- delete expenses
- read system logs and sync errors

Evidence:

- `functions/src/index.ts:1116`
- `functions/src/index.ts:1118`
- `functions/src/index.ts:1119`
- `functions/src/index.ts:1120`
- `firestore.rules:61`
- `firestore.rules:68`
- `firestore.rules:75`
- `firestore.rules:208`
- `firestore.rules:215`
- `firestore.rules:410`
- `firestore.rules:436`
- `firestore.rules:446`
- `firestore.rules:494`
- `firestore.rules:509`

### Business owner summary

Frontend says "restricted admin".
Backend says "full admin/manager".

## Admin Role

### Frontend visibility

Admin gets sidebar access to everything business owner gets, plus:

- DM
- Unified Chat
- Stock Control
- Tax Reporting

Evidence:

- `components/Sidebar.tsx:185`
- `components/Sidebar.tsx:189`
- `components/Sidebar.tsx:193`
- `components/Sidebar.tsx:200`

### User management

Admin can:

- Add users
- Create roles:
  - `admin`
  - `business-owner`
  - `staff`
  - `customer`
- Manage all users in UI except special super-admin limitations

Evidence:

- `components/UserFormModal.tsx:141`
- `components/UserFormModal.tsx:195`

### Backend

Admin has the same Firestore claim power as business owner and super-admin for most operations.

Evidence:

- `functions/src/index.ts:1115`
- `functions/src/index.ts:1118`
- `functions/src/index.ts:1119`
- `functions/src/index.ts:1120`

## Super Admin Role

### Frontend visibility

Super admin gets all admin-visible modules plus:

- Vozz settings tab
- Full role options in user creation/edit UI
- Refresh users button in User Management

Evidence:

- `components/UserFormModal.tsx:138`
- `components/Settings.tsx:441`
- `components/Settings.tsx:2946`
- `components/UserManagement.tsx:130`

### Backend

In Firestore and claim structure, super-admin is mostly not more powerful than admin/business-owner.

Main special intent is in user creation logic, but that protection appears weak because of claim overlap.

Evidence:

- `firestore.rules:9`
- `functions/src/index.ts:510`
- `functions/src/index.ts:511`

## Collection-by-Collection Permission List

### Public/Product Data

- `/inventory`: public read for live items, admin write
- `/publicProducts`: public read/list, admin write
- `/products/{id}`:
  - authenticated read for all
  - unauthenticated read only for live/default-live products
  - staff create/update
  - manager delete
- `/products`:
  - authenticated staff/admin/manager list/read
  - unauthenticated list allowed

References:

- `firestore.rules:46`
- `firestore.rules:52`
- `firestore.rules:55`
- `firestore.rules:108`
- `firestore.rules:351`

### Sales / Orders / Operations

- `/sales`: all authenticated users read; staff create/update; manager delete
- `/preOrders`: all authenticated users read; staff create/update; manager delete
- `/preOrders/{id}/payments`: authenticated read; staff create/update; manager delete
- `/purchaseOrders`: all authenticated users read; staff create/update; manager delete
- `/layawayOrders`: all authenticated users read; staff create/update; manager delete
- `/giftCards`: all authenticated users read; staff create/update; manager delete
- `/appointments`: all authenticated users read; staff create/update; manager delete
- `/offlineTransactions`: admin read only; staff create only

References:

- `firestore.rules:121`
- `firestore.rules:143`
- `firestore.rules:165`
- `firestore.rules:176`
- `firestore.rules:187`
- `firestore.rules:198`
- `firestore.rules:333`

### Customers / CRM

- `/customers/{id}`:
  - any authenticated user can read any customer
  - customer can read own
  - customer can self-create own doc
  - customer can update own profile except protected fields
  - staff can update any customer
  - manager can delete
- `/customers`: any authenticated user can read/list

UI:

- CRM edit controls only for `super-admin`, `admin`, `business-owner`
- Staff can still update customers at backend level if they invoke writes elsewhere

References:

- `firestore.rules:364`
- `firestore.rules:381`
- `components/CRM.tsx:36`

### Users / Roles / Identity

- `/users/{id}`:
  - own read allowed
  - admin read all
  - staff/admin read entire user data
  - owner can self-update limited fields
  - admin update/create/delete
- `/users`: staff/admin can read/list

UI:

- Business owner can only manage staff in UI
- Admin can manage broad set
- Super admin can manage all roles

References:

- `firestore.rules:75`
- `firestore.rules:96`
- `components/UserManagement.tsx:26`
- `components/UserFormModal.tsx:138`
- `components/UserFormModal.tsx:141`
- `components/UserFormModal.tsx:144`

### Financials

- `/expenses`: authenticated read; manager create/update; admin delete
- `/bankAccounts`: authenticated read; admin manage
- `/bankReconciliations`: authenticated read; admin manage
- `/payrolls`: own-or-admin read; admin manage

UI:

- Financials page visible only to `super-admin`, `admin`, `business-owner`
- Staff still can read many financial collections in backend rules

References:

- `firestore.rules:208`
- `firestore.rules:215`
- `firestore.rules:325`
- `firestore.rules:456`
- `components/Sidebar.tsx:197`

### Tasks / Warehouse / HR

- `/tasks`: authenticated read; staff create/update; manager delete
- `/warehouseLayouts`: authenticated read; staff manage
- `/pickLists`: authenticated read; staff manage
- `/trainingCourses`: authenticated read; admin manage
- `/userTrainings`: own-or-admin read; admin manage
- `/performanceEvaluations`: own-or-admin read; admin manage
- `/timeEntries`: own-or-admin read; staff create/update; admin delete
- `/leaveRequests`: own-or-admin read; staff create/update; admin delete
- `/skills`, `/userSkills`, `/skillAssessments`: mostly authenticated read or own-or-admin read; admin manage

References:

- `firestore.rules:154`
- `firestore.rules:250`
- `firestore.rules:257`
- `firestore.rules:265`
- `firestore.rules:272`
- `firestore.rules:278`
- `firestore.rules:285`
- `firestore.rules:292`
- `firestore.rules:299`
- `firestore.rules:305`
- `firestore.rules:312`

### Logs / Audit / Monitoring

- `/inventoryLogs`: authenticated read; staff create; manager delete; no update
- `/history`: authenticated read based on branch/role logic
- `/system_logs`: admin read only; Cloud Functions write only
- `/syncErrors`: admin read only
- `/syncQueue`: own job read; admin read all; manager delete

References:

- `firestore.rules:399`
- `firestore.rules:468`
- `firestore.rules:424`
- `firestore.rules:436`
- `firestore.rules:446`

### Settings / System / Marketplaces

- `/settings/appSettings`: authenticated read; admin write
- `/settings/company`: authenticated read; admin write
- `/marketplaceSettings`: admin read/write
- `/marketplaces`: authenticated read; admin write

UI:

- Settings visible to `super-admin`, `admin`, `business-owner`
- Connect integrations tab effectively admin/super-admin only
- Vozz tab super-admin only

References:

- `firestore.rules:410`
- `firestore.rules:416`
- `firestore.rules:494`
- `firestore.rules:509`
- `components/Settings.tsx:441`
- `components/Settings.tsx:1685`
- `components/Settings.tsx:1702`
- `components/Settings.tsx:2946`

## Frontend Module Visibility Matrix

### Visible in sidebar for all internal staff roles

- Dashboard
- Inventory
- POS
- Credit / Debt
- Track
- Aftersales
- Tasks

### Visible only to `super-admin`, `admin`, `business-owner`

- CRM
- Financials
- HRM
- Audit Log
- User Management
- Settings
- Branch switcher

### Visible only to `super-admin` and `admin`

- DM
- Unified Chat
- Stock Control
- Tax Reporting

### Visible only to `super-admin`

- Vozz settings tab

References:

- `components/Sidebar.tsx:102`
- `components/Sidebar.tsx:172`
- `components/Sidebar.tsx:181`
- `components/Sidebar.tsx:185`
- `components/Sidebar.tsx:189`
- `components/Sidebar.tsx:193`
- `components/Sidebar.tsx:197`
- `components/Sidebar.tsx:200`
- `components/Sidebar.tsx:203`
- `components/Sidebar.tsx:207`
- `components/Sidebar.tsx:210`
- `components/Sidebar.tsx:213`
- `components/Settings.tsx:441`

## Overall Conclusion

### Intended model in UI

- `super-admin` = highest level
- `admin` = operational admin
- `business-owner` = business oversight, narrower than admin
- `staff` = operational user
- `customer` = portal user
- `public` = storefront visitor

### Actual backend model

- `super-admin`, `admin`, `business-owner` are almost the same
- `staff` is broad and can read a lot of sensitive business data
- `customer` is distinct
- `public` is storefront-only

## Recommended Fixes

1. Separate claims properly for `business-owner`, `admin`, and `super-admin`.
2. Remove `admin: true` and `manager: true` from `business-owner` if that role should be narrower.
3. Fix super-admin creation check so it requires actual `role === 'super-admin'`, not `(admin && manager)`.
4. Tighten reads on sensitive collections:
   - customers
   - sales
   - expenses
   - bank accounts
   - bank reconciliations
   - purchase orders
   - pre-orders
5. Do not rely on frontend/sidebar visibility as a security boundary.
6. Align the RBAC matrix component with the real Firestore rules, because it currently describes a stricter model than the backend actually enforces.
