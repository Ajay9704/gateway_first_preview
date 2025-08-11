const { test } = require('tap');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// Import the auth plugin directly
const authPlugin = require('../src/plugins/auth');

test('Authentication Utility Functions', async (t) => {
    // Create a minimal fastify instance for testing
    const mockFastify = {
        decorate: (name, obj) => {
            mockFastify[name] = obj;
        },
        log: {
            info: () => { },
            error: () => { }
        }
    };

    // Register the auth plugin
    await authPlugin(mockFastify, {});

    t.test('API Key utilities', async (t) => {
        t.test('should hash API key consistently', (t) => {
            const apiKey = 'test-api-key';
            const hash1 = mockFastify.auth.hashApiKey(apiKey);
            const hash2 = mockFastify.auth.hashApiKey(apiKey);

            t.equal(hash1, hash2, 'Same API key should produce same hash');
            t.equal(hash1.length, 64, 'SHA-256 hash should be 64 characters');
            t.end();
        });

        t.test('should generate unique API keys', (t) => {
            const key1 = mockFastify.auth.generateApiKey();
            const key2 = mockFastify.auth.generateApiKey();

            t.not(key1, key2, 'Generated keys should be unique');
            t.ok(key1.startsWith('gw_'), 'Keys should have gw_ prefix');
            t.ok(key2.startsWith('gw_'), 'Keys should have gw_ prefix');
            t.end();
        });
    });

    t.test('JWT utilities', async (t) => {
        process.env.JWT_SECRET = 'test-secret';
        process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

        t.test('should generate and verify JWT tokens', (t) => {
            const payload = { id: 1, email: 'test@example.com' };
            const token = mockFastify.auth.generateJWT(payload);
            const verified = mockFastify.auth.verifyJWT(token);

            t.ok(token, 'Should generate token');
            t.equal(verified.id, payload.id, 'Should verify token correctly');
            t.equal(verified.email, payload.email, 'Should preserve payload data');
            t.end();
        });

        t.test('should generate and verify refresh tokens', (t) => {
            const payload = { id: 1, email: 'test@example.com' };
            const refreshToken = mockFastify.auth.generateRefreshToken(payload);
            const verified = mockFastify.auth.verifyRefreshToken(refreshToken);

            t.ok(refreshToken, 'Should generate refresh token');
            t.equal(verified.id, payload.id, 'Should verify refresh token correctly');
            t.equal(verified.email, payload.email, 'Should preserve payload data');
            t.end();
        });

        t.test('should reject invalid JWT tokens', (t) => {
            const result = mockFastify.auth.verifyJWT('invalid-token');
            t.equal(result, null, 'Should return null for invalid token');
            t.end();
        });
    });

    t.test('Password utilities', async (t) => {
        t.test('should hash and verify passwords', async (t) => {
            const password = 'test-password';
            const hash = await mockFastify.auth.hashPassword(password);
            const isValid = await mockFastify.auth.verifyPassword(password, hash);
            const isInvalid = await mockFastify.auth.verifyPassword('wrong-password', hash);

            t.ok(hash, 'Should generate password hash');
            t.not(hash, password, 'Hash should be different from password');
            t.ok(isValid, 'Should verify correct password');
            t.notOk(isInvalid, 'Should reject incorrect password');
        });
    });

    t.test('Basic Auth utilities', async (t) => {
        t.test('should parse Basic Auth header', (t) => {
            const credentials = Buffer.from('username:password').toString('base64');
            const authHeader = `Basic ${credentials}`;

            const parsed = mockFastify.auth.parseBasicAuth(authHeader);
            t.equal(parsed.username, 'username', 'Should extract username');
            t.equal(parsed.password, 'password', 'Should extract password');
            t.end();
        });

        t.test('should handle invalid Basic Auth header', (t) => {
            const result1 = mockFastify.auth.parseBasicAuth('Bearer token');
            const result2 = mockFastify.auth.parseBasicAuth('Basic invalid-base64');

            t.equal(result1, null, 'Should return null for non-Basic auth');
            t.equal(result2, null, 'Should return null for invalid base64');
            t.end();
        });
    });

    t.test('Permission utilities', async (t) => {
        t.test('should check permissions correctly', (t) => {
            const auth = mockFastify.auth;

            t.ok(auth.hasPermission(['read', 'write'], 'read'), 'Should allow existing permission');
            t.ok(auth.hasPermission(['admin'], 'anything'), 'Admin should have all permissions');
            t.ok(auth.hasPermission(['*'], 'anything'), 'Wildcard should have all permissions');
            t.notOk(auth.hasPermission(['read'], 'write'), 'Should deny missing permission');
            t.notOk(auth.hasPermission(null, 'read'), 'Should deny null permissions');
            t.notOk(auth.hasPermission([], 'read'), 'Should deny empty permissions');
            t.end();
        });

        t.test('should check roles correctly', (t) => {
            const auth = mockFastify.auth;

            t.ok(auth.hasRole(['user', 'admin'], 'user'), 'Should allow existing role');
            t.ok(auth.hasRole(['admin'], 'anything'), 'Admin should have all roles');
            t.ok(auth.hasRole(['super_admin'], 'anything'), 'Super admin should have all roles');
            t.notOk(auth.hasRole(['user'], 'admin'), 'Should deny missing role');
            t.notOk(auth.hasRole(null, 'user'), 'Should deny null roles');
            t.notOk(auth.hasRole([], 'user'), 'Should deny empty roles');
            t.end();
        });
    });

    t.test('IP whitelist utilities', async (t) => {
        t.test('should check IP whitelist correctly', (t) => {
            const auth = mockFastify.auth;

            t.ok(auth.isIPWhitelisted('192.168.1.1', ['192.168.1.1', '10.0.0.1']), 'Should allow whitelisted IP');
            t.notOk(auth.isIPWhitelisted('192.168.1.2', ['192.168.1.1', '10.0.0.1']), 'Should deny non-whitelisted IP');
            t.ok(auth.isIPWhitelisted('192.168.1.1', null), 'Should allow any IP when no whitelist');
            t.ok(auth.isIPWhitelisted('192.168.1.1', []), 'Should allow any IP when empty whitelist');
            t.end();
        });
    });
});

test('Authentication Methods', async (t) => {
    // Mock fastify with database methods
    const mockFastify = {
        decorate: (name, obj) => {
            mockFastify[name] = obj;
        },
        log: {
            info: () => { },
            error: () => { }
        },
        db: {
            getDeveloperByEmail: async (email) => {
                if (email === 'test@example.com') {
                    return {
                        id: 1,
                        email: 'test@example.com',
                        name: 'Test User',
                        is_active: true,
                        password_hash: await bcrypt.hash('password', 12),
                        tenant_id: 1,
                        permissions: ['read'],
                        roles: ['developer']
                    };
                }
                return null;
            }
        },
        rateLimit: {
            getCachedApiKey: async () => null,
            cacheApiKey: async () => { }
        }
    };

    // Register the auth plugin
    await authPlugin(mockFastify, {});

    t.test('API Key authentication method', async (t) => {
        // Mock database response for API key
        mockFastify.db.getApiKeyByHash = async (hash) => {
            if (hash === mockFastify.auth.hashApiKey('valid-key')) {
                return {
                    id: 1,
                    user_id: 1,
                    is_active: true,
                    expires_at: null,
                    ip_whitelist: null,
                    permissions: ['read', 'write'],
                    roles: ['user'],
                    email: 'test@example.com',
                    user_name: 'Test User',
                    tenant_id: 1
                };
            }
            return null;
        };

        const mockRequest = { ip: '192.168.1.1' };

        t.test('should authenticate valid API key', async (t) => {
            const result = await mockFastify.auth.authenticateApiKey(mockRequest, 'valid-key');

            t.ok(result.success, 'Should succeed with valid key');
            t.equal(result.user.email, 'test@example.com', 'Should return user data');
            t.same(result.user.permissions, ['read', 'write'], 'Should return permissions');
        });

        t.test('should reject invalid API key', async (t) => {
            const result = await mockFastify.auth.authenticateApiKey(mockRequest, 'invalid-key');

            t.notOk(result.success, 'Should fail with invalid key');
            t.equal(result.error, 'Invalid API key', 'Should return appropriate error');
        });
    });

    t.test('Basic Auth authentication method', async (t) => {
        const mockRequest = {};

        t.test('should authenticate valid credentials', async (t) => {
            const credentials = { username: 'test@example.com', password: 'password' };
            const result = await mockFastify.auth.authenticateBasicAuth(mockRequest, credentials);

            t.ok(result.success, 'Should succeed with valid credentials');
            t.equal(result.user.email, 'test@example.com', 'Should return user data');
            t.same(result.user.roles, ['developer'], 'Should return roles');
        });

        t.test('should reject invalid credentials', async (t) => {
            const credentials = { username: 'test@example.com', password: 'wrong-password' };
            const result = await mockFastify.auth.authenticateBasicAuth(mockRequest, credentials);

            t.notOk(result.success, 'Should fail with invalid credentials');
            t.equal(result.error, 'Invalid credentials', 'Should return appropriate error');
        });

        t.test('should reject non-existent user', async (t) => {
            const credentials = { username: 'nonexistent@example.com', password: 'password' };
            const result = await mockFastify.auth.authenticateBasicAuth(mockRequest, credentials);

            t.notOk(result.success, 'Should fail with non-existent user');
            t.equal(result.error, 'Invalid credentials', 'Should return appropriate error');
        });
    });
});