import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessBranch, canManageUserRole, getAllowedBranchIds, getBranchScopeType, hasAdminPrivileges, hasGlobalScope, isAllowedEndpointOrigin, isSuperAdmin, isValidMarketplace, isValidUid } from './security';

test('hasAdminPrivileges allows only admin-level roles', () => {
    assert.equal(hasAdminPrivileges({ admin: true }), true);
    assert.equal(hasAdminPrivileges({ role: 'admin' }), true);
    assert.equal(hasAdminPrivileges({ role: 'super-admin' }), true);
    assert.equal(hasAdminPrivileges({ role: 'business-owner' }), false);
    assert.equal(hasAdminPrivileges({ role: 'staff' }), false);
    assert.equal(hasAdminPrivileges(undefined), false);
});

test('isSuperAdmin only matches explicit super-admin claims', () => {
    assert.equal(isSuperAdmin({ role: 'super-admin' }), true);
    assert.equal(isSuperAdmin({ superAdmin: true }), true);
    assert.equal(isSuperAdmin({ role: 'admin', admin: true, manager: true }), false);
});

test('canManageUserRole enforces hierarchy', () => {
    assert.equal(canManageUserRole({ role: 'super-admin' }, 'super-admin'), true);
    assert.equal(canManageUserRole({ role: 'super-admin' }, 'manager'), true);
    assert.equal(canManageUserRole({ role: 'admin' }, 'super-admin'), false);
    assert.equal(canManageUserRole({ role: 'admin' }, 'admin'), true);
    assert.equal(canManageUserRole({ role: 'admin' }, 'manager'), true);
    assert.equal(canManageUserRole({ role: 'business-owner', owner: true }, 'staff'), true);
    assert.equal(canManageUserRole({ role: 'business-owner', owner: true }, 'manager'), false);
    assert.equal(canManageUserRole({ role: 'business-owner', owner: true }, 'customer'), false);
    assert.equal(canManageUserRole({ role: 'business-owner', owner: true }, 'admin'), false);
});

test('branch scope helpers support explicit global and branch scopes', () => {
    assert.equal(getBranchScopeType({ branchScopeType: 'global' }), 'global');
    assert.equal(getBranchScopeType({ branchScopeType: 'branch' }), 'branch');
    assert.equal(getBranchScopeType({}), '');

    assert.equal(hasGlobalScope({ role: 'business-owner', owner: true }), true);
    assert.equal(hasGlobalScope({ role: 'staff', branchScopeType: 'global' }), true);
    assert.equal(hasGlobalScope({ role: 'staff', branchScopeType: 'branch', branchId: 'MAIN' }), false);

    assert.deepEqual(getAllowedBranchIds({ branchIds: ['MAIN', 'BR-2'] }), ['MAIN', 'BR-2']);
    assert.deepEqual(getAllowedBranchIds({ branchId: 'MAIN' }), ['MAIN']);
    assert.deepEqual(getAllowedBranchIds({}), []);

    assert.equal(canAccessBranch({ role: 'admin', admin: true }, 'BR-2'), true);
    assert.equal(canAccessBranch({ role: 'staff', branchScopeType: 'branch', branchId: 'MAIN' }, 'MAIN'), true);
    assert.equal(canAccessBranch({ role: 'staff', branchScopeType: 'branch', branchIds: ['MAIN', 'BR-2'] }, 'BR-2'), true);
    assert.equal(canAccessBranch({ role: 'staff', branchScopeType: 'branch', branchId: 'MAIN' }, 'BR-2'), false);
    assert.equal(canAccessBranch(undefined, 'MAIN'), false);
});

test('isValidUid enforces expected format', () => {
    assert.equal(isValidUid('abc12345'), true);
    assert.equal(isValidUid('uid:with-dash_123'), true);
    assert.equal(isValidUid('short'), false);
    assert.equal(isValidUid('bad uid with spaces'), false);
});

test('isValidMarketplace only allows known values', () => {
    assert.equal(isValidMarketplace('shopee'), true);
    assert.equal(isValidMarketplace('meta'), true);
    assert.equal(isValidMarketplace('amazon'), false);
});

test('isAllowedEndpointOrigin matches only allowlisted origins', () => {
    const allowList = ['http://127.0.0.1:11434', 'https://llm.internal.company'];
    assert.equal(isAllowedEndpointOrigin('http://127.0.0.1:11434', allowList), true);
    assert.equal(isAllowedEndpointOrigin('http://127.0.0.1:11434/api/chat', allowList), true);
    assert.equal(isAllowedEndpointOrigin('http://127.0.0.1:8080', allowList), false);
    assert.equal(isAllowedEndpointOrigin('not-a-url', allowList), false);
});
