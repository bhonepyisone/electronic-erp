"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const security_1 = require("./security");
(0, node_test_1.default)('hasAdminPrivileges allows only admin-level roles', () => {
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ admin: true }), true);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'admin' }), true);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'super-admin' }), true);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'business-owner' }), false);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'staff' }), false);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)(undefined), false);
});
(0, node_test_1.default)('isSuperAdmin only matches explicit super-admin claims', () => {
    strict_1.default.equal((0, security_1.isSuperAdmin)({ role: 'super-admin' }), true);
    strict_1.default.equal((0, security_1.isSuperAdmin)({ superAdmin: true }), true);
    strict_1.default.equal((0, security_1.isSuperAdmin)({ role: 'admin', admin: true, manager: true }), false);
});
(0, node_test_1.default)('canManageUserRole enforces hierarchy', () => {
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'super-admin' }, 'super-admin'), true);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'super-admin' }, 'manager'), true);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'admin' }, 'super-admin'), false);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'admin' }, 'admin'), true);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'admin' }, 'manager'), true);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'business-owner', owner: true }, 'staff'), true);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'business-owner', owner: true }, 'manager'), false);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'business-owner', owner: true }, 'customer'), false);
    strict_1.default.equal((0, security_1.canManageUserRole)({ role: 'business-owner', owner: true }, 'admin'), false);
});
(0, node_test_1.default)('branch scope helpers support explicit global and branch scopes', () => {
    strict_1.default.equal((0, security_1.getBranchScopeType)({ branchScopeType: 'global' }), 'global');
    strict_1.default.equal((0, security_1.getBranchScopeType)({ branchScopeType: 'branch' }), 'branch');
    strict_1.default.equal((0, security_1.getBranchScopeType)({}), '');
    strict_1.default.equal((0, security_1.hasGlobalScope)({ role: 'business-owner', owner: true }), true);
    strict_1.default.equal((0, security_1.hasGlobalScope)({ role: 'staff', branchScopeType: 'global' }), true);
    strict_1.default.equal((0, security_1.hasGlobalScope)({ role: 'staff', branchScopeType: 'branch', branchId: 'MAIN' }), false);
    strict_1.default.deepEqual((0, security_1.getAllowedBranchIds)({ branchIds: ['MAIN', 'BR-2'] }), ['MAIN', 'BR-2']);
    strict_1.default.deepEqual((0, security_1.getAllowedBranchIds)({ branchId: 'MAIN' }), ['MAIN']);
    strict_1.default.deepEqual((0, security_1.getAllowedBranchIds)({}), []);
    strict_1.default.equal((0, security_1.canAccessBranch)({ role: 'admin', admin: true }, 'BR-2'), true);
    strict_1.default.equal((0, security_1.canAccessBranch)({ role: 'staff', branchScopeType: 'branch', branchId: 'MAIN' }, 'MAIN'), true);
    strict_1.default.equal((0, security_1.canAccessBranch)({ role: 'staff', branchScopeType: 'branch', branchIds: ['MAIN', 'BR-2'] }, 'BR-2'), true);
    strict_1.default.equal((0, security_1.canAccessBranch)({ role: 'staff', branchScopeType: 'branch', branchId: 'MAIN' }, 'BR-2'), false);
    strict_1.default.equal((0, security_1.canAccessBranch)(undefined, 'MAIN'), false);
});
(0, node_test_1.default)('isValidUid enforces expected format', () => {
    strict_1.default.equal((0, security_1.isValidUid)('abc12345'), true);
    strict_1.default.equal((0, security_1.isValidUid)('uid:with-dash_123'), true);
    strict_1.default.equal((0, security_1.isValidUid)('short'), false);
    strict_1.default.equal((0, security_1.isValidUid)('bad uid with spaces'), false);
});
(0, node_test_1.default)('isValidMarketplace only allows known values', () => {
    strict_1.default.equal((0, security_1.isValidMarketplace)('shopee'), true);
    strict_1.default.equal((0, security_1.isValidMarketplace)('meta'), true);
    strict_1.default.equal((0, security_1.isValidMarketplace)('amazon'), false);
});
(0, node_test_1.default)('isAllowedEndpointOrigin matches only allowlisted origins', () => {
    const allowList = ['http://127.0.0.1:11434', 'https://llm.internal.company'];
    strict_1.default.equal((0, security_1.isAllowedEndpointOrigin)('http://127.0.0.1:11434', allowList), true);
    strict_1.default.equal((0, security_1.isAllowedEndpointOrigin)('http://127.0.0.1:11434/api/chat', allowList), true);
    strict_1.default.equal((0, security_1.isAllowedEndpointOrigin)('http://127.0.0.1:8080', allowList), false);
    strict_1.default.equal((0, security_1.isAllowedEndpointOrigin)('not-a-url', allowList), false);
});
//# sourceMappingURL=security.test.js.map