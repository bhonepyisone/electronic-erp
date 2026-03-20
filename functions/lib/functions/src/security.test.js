"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const security_1 = require("./security");
(0, node_test_1.default)('hasAdminPrivileges allows admin claim and admin roles', () => {
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ admin: true }), true);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'admin' }), true);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'business-owner' }), true);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)({ role: 'staff' }), false);
    strict_1.default.equal((0, security_1.hasAdminPrivileges)(undefined), false);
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