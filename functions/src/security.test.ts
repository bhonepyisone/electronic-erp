import test from 'node:test';
import assert from 'node:assert/strict';
import { hasAdminPrivileges, isAllowedEndpointOrigin, isValidMarketplace, isValidUid } from './security';

test('hasAdminPrivileges allows admin claim and admin roles', () => {
    assert.equal(hasAdminPrivileges({ admin: true }), true);
    assert.equal(hasAdminPrivileges({ role: 'admin' }), true);
    assert.equal(hasAdminPrivileges({ role: 'business-owner' }), true);
    assert.equal(hasAdminPrivileges({ role: 'staff' }), false);
    assert.equal(hasAdminPrivileges(undefined), false);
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
