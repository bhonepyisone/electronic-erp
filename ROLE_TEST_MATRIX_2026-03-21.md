# Role Verification Matrix

Generated: 2026-04-02T11:54:23.115Z

## Backend Checks
- PASS public privilege shape: admin=false business=false super=false
- PASS customer privilege shape: admin=false business=false super=false
- PASS staff privilege shape: admin=false business=false super=false
- PASS manager privilege shape: admin=false business=false super=false
- PASS business-owner privilege shape: admin=false business=true super=false
- PASS admin privilege shape: admin=true business=true super=false
- PASS super-admin privilege shape: admin=true business=true super=true
- PASS super-admin -> super-admin: canManage=true
- PASS super-admin -> admin: canManage=true
- PASS admin -> super-admin: canManage=false
- PASS admin -> admin: canManage=true
- PASS admin -> manager: canManage=true
- PASS admin -> business-owner: canManage=true
- PASS business-owner -> staff: canManage=true
- PASS business-owner -> manager: canManage=false
- PASS business-owner -> customer: canManage=false
- PASS manager -> staff: canManage=false
- PASS staff -> staff: canManage=false
- PASS customer -> customer: canManage=false
- PASS public -> staff: canManage=false

## UI Guard Checks
- PASS Sidebar keeps Settings and admin tools limited to admin/super-admin: pattern matched
- PASS Settings screen restricts access to admin/super-admin: pattern matched
- PASS Customer portal moderation is admin-only: pattern matched
- PASS Expense approvals include business-owner visibility: pattern matched
- PASS Stock control blocks non-admin direct access: pattern matched
- PASS Unified chat is admin-only: pattern matched
- PASS System logs are admin-only: pattern matched

Overall: PASS
