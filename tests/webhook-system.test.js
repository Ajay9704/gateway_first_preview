const { test, expect, beforeAll, afterAll, beforeEach, afterEach } = require('@jest/globals');
const fastify = require('fastify');
const nock = require('nock');
const crypto = require('crypto');

// Test setup
let app;
let db;

beforeAll(async () => {
  // Create test Fastify instance
  app = fastify({ logger: false });
  
  // Mock database
  const mockDb = {
    pool: {
      query: jest.fn()
    }
  };
  
  app.decorate('db', mockDb);
  db = mockDb;
  
  // Register webhook plugin
  await app.register(require('../src/plugins/webhooks'));
  
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  jest.clearAllMocks();
  nock.cleanAll();
});

afterEach(() => {
  nock.cleanAll();
});

describe('Enhanced Webhook System', () => {
  describe('Webhook Utilities', () => {
    test('should trigger webhooks for tenant and event', async () => {
      const mockWebhooks = [
        {
          id: 1,
          tenant_id: 1,
          url: 'https://example.com/webhook1',
          events: ['api_key_created'],
          secret: 'secret1',
          timeout: 10000,
          failure_count: 0
        },
        {
          id: 2,
          tenant_id: 1,
          url: 'https://example.com/webhook2',
          events: ['api_key_created', 'rate_limit_exceeded'],
          secret: 'secret2',
          timeout: 15000,
          failure_count: 0
        }
      ];

      db.pool.query.mockResolvedValueOnce({ rows: mockWebhooks });
      
      // Mock successful webhook deliveries
      nock('https://example.com')
        .post('/webhook1')
        .reply(200, { success: true })
        .post('/webhook2')
        .reply(200, { success: true });

      // Mock delivery logging
      db.pool.query.mockResolvedValue({ rows: [] });

      const testData = { api_key_id: 123, name: 'Test Key' };
      await app.webhooks.trigger(1, 'api_key_created', testData);

      // Verify database queries
      expect(db.pool.query).toHaveBeenCalledWith(
        'SELECT * FROM webhooks WHERE tenant_id = $1 AND $2 = ANY(events) AND is_active = true',
        [1, 'api_key_created']
      );

      // Verify webhook calls were made
      expect(nock.isDone()).toBe(true);
    });

    test('should handle webhook delivery with retry logic', async () => {
      const webhook = {
        id: 1,
        tenant_id: 1,
        url: 'https://example.com/webhook',
        events: ['test_event'],
        secret: 'test-secret',
        timeout: 5000,
        failure_count: 0
      };

      // Mock first two attempts fail, third succeeds
      nock('https://example.com')
        .post('/webhook')
        .reply(500, 'Internal Server Error')
        .post('/webhook')
        .reply(500, 'Internal Server Error')
        .post('/webhook')
        .reply(200, { success: true });

      // Mock delivery logging
      db.pool.query.mockResolvedValue({ rows: [] });

      const testData = { message: 'test' };
      const result = await app.webhooks.sendWithRetry(webhook, 'test_event', testData);

      expect(result.status).toBe(200);
      expect(nock.isDone()).toBe(true);
    });

    test('should handle final failure after max retries', async () => {
      const webhook = {
        id: 1,
        tenant_id: 1,
        url: 'https://example.com/webhook',
        events: ['test_event'],
        secret: 'test-secret',
        timeout: 5000,
        failure_count: 5
      };

      // Mock all attempts fail
      nock('https://example.com')
        .post('/webhook')
        .times(3)
        .reply(500, 'Internal Server Error');

      // Mock delivery logging and failure handling
      db.pool.query.mockResolvedValue({ rows: [] });

      const testData = { message: 'test' };
      
      await expect(
        app.webhooks.sendWithRetry(webhook, 'test_event', testData)
      ).rejects.toThrow();

      expect(nock.isDone()).toBe(true);
    });

    test('should generate correct webhook signature', () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret';
      
      const signature = app.webhooks.generateSignature(payload, secret);
      
      const expectedSignature = 'sha256=' + crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex');
      
      expect(signature).toBe(expectedSignature);
    });

    test('should verify webhook signature correctly', () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret';
      const signature = app.webhooks.generateSignature(payload, secret);
      
      const isValid = app.webhooks.verifySignature(payload, signature, secret);
      expect(isValid).toBe(true);
      
      const isInvalid = app.webhooks.verifySignature(payload, 'invalid-signature', secret);
      expect(isInvalid).toBe(false);
    });

    test('should log webhook delivery attempts', async () => {
      db.pool.query.mockResolvedValueOnce({ rows: [] });

      await app.webhooks.logDelivery(1, 'test_event', 'success', {
        attempt: 1,
        status_code: 200,
        response_time: 150
      });

      expect(db.pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO webhook_deliveries'),
        [1, 'test_event', 'success', 1, 200, 150, null]
      );
    });

    test('should handle final failure and update webhook', async () => {
      const webhook = {
        id: 1,
        tenant_id: 1,
        url: 'https://example.com/webhook',
        failure_count: 9
      };

      db.pool.query.mockResolvedValue({ rows: [] });

      const error = new Error('Connection timeout');
      await app.webhooks.handleFinalFailure(webhook, 'test_event', error);

      expect(db.pool.query).toHaveBeenCalledWith(
        'UPDATE webhooks SET failure_count = failure_count + 1, last_failure_at = NOW() WHERE id = $1',
        [1]
      );
    });

    test('should disable webhook after too many failures', async () => {
      const webhook = {
        id: 1,
        tenant_id: 1,
        url: 'https://example.com/webhook',
        failure_count: 10
      };

      db.pool.query.mockResolvedValue({ rows: [] });

      const error = new Error('Connection timeout');
      await app.webhooks.handleFinalFailure(webhook, 'test_event', error);

      expect(db.pool.query).toHaveBeenCalledWith(
        'UPDATE webhooks SET is_active = false, disabled_reason = $1 WHERE id = $2',
        ['Too many failures', 1]
      );
    });

    test('should get webhook analytics', async () => {
      const mockAnalytics = [
        {
          id: 1,
          url: 'https://example.com/webhook',
          events: ['api_key_created'],
          total_deliveries: 100,
          successful_deliveries: 95,
          failed_deliveries: 5,
          avg_response_time: 250,
          last_delivery_at: '2024-01-01T12:00:00Z'
        }
      ];

      db.pool.query.mockResolvedValueOnce({ rows: mockAnalytics });

      const analytics = await app.webhooks.getAnalytics(1, null, '7d');

      expect(analytics).toEqual(mockAnalytics);
      expect(db.pool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        [1, '7 days']
      );
    });

    test('should test webhook connectivity', async () => {
      const webhook = {
        id: 1,
        url: 'https://example.com/webhook',
        secret: 'test-secret',
        timeout: 10000
      };

      nock('https://example.com')
        .post('/webhook')
        .reply(200, { success: true });

      db.pool.query.mockResolvedValue({ rows: [] });

      const result = await app.webhooks.testWebhook(webhook);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.message).toBe('Webhook test successful');
    });

    test('should handle webhook test failure', async () => {
      const webhook = {
        id: 1,
        url: 'https://example.com/webhook',
        secret: 'test-secret',
        timeout: 10000
      };

      nock('https://example.com')
        .post('/webhook')
        .reply(500, 'Internal Server Error');

      db.pool.query.mockResolvedValue({ rows: [] });

      const result = await app.webhooks.testWebhook(webhook);

      expect(result.success).toBe(false);
      expect(result.status_code).toBe(500);
      expect(result.message).toBe('Webhook test failed');
    });
  });

  describe('Webhook API Endpoints', () => {
    beforeEach(() => {
      // Mock authentication
      app.decorate('authenticate', async (request, reply) => {
        request.user = { id: 1, tenant_id: 1 };
      });
    });

    test('should create webhook with enhanced fields', async () => {
      const mockWebhook = {
        id: 1,
        url: 'https://example.com/webhook',
        events: ['api_key_created'],
        timeout: 15000,
        description: 'Test webhook',
        created_at: '2024-01-01T12:00:00Z'
      };

      db.pool.query.mockResolvedValueOnce({ rows: [mockWebhook] });

      const response = await app.inject({
        method: 'POST',
        url: '/webhooks',
        payload: {
          url: 'https://example.com/webhook',
          events: ['api_key_created'],
          timeout: 15000,
          description: 'Test webhook'
        }
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.url).toBe('https://example.com/webhook');
      expect(body.timeout).toBe(15000);
      expect(body.description).toBe('Test webhook');
      expect(body.secret).toBeDefined();
    });

    test('should list webhooks with analytics', async () => {
      const mockWebhooks = [
        {
          id: 1,
          url: 'https://example.com/webhook',
          events: ['api_key_created'],
          total_deliveries: 50,
          successful_deliveries: 48,
          failed_deliveries: 2,
          avg_response_time: 200
        }
      ];

      db.pool.query.mockResolvedValueOnce({ rows: mockWebhooks });

      const response = await app.inject({
        method: 'GET',
        url: '/webhooks?include_analytics=true&time_range=7d'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.webhooks).toEqual(mockWebhooks);
    });

    test('should get webhook details with analytics', async () => {
      const mockWebhook = {
        id: 1,
        url: 'https://example.com/webhook',
        events: ['api_key_created'],
        is_active: true,
        timeout: 10000,
        description: 'Test webhook',
        failure_count: 0,
        created_at: '2024-01-01T12:00:00Z'
      };

      const mockAnalytics = {
        total_deliveries: 100,
        successful_deliveries: 95,
        failed_deliveries: 5,
        avg_response_time: 250
      };

      db.pool.query
        .mockResolvedValueOnce({ rows: [mockWebhook] })
        .mockResolvedValueOnce({ rows: [mockAnalytics] });

      const response = await app.inject({
        method: 'GET',
        url: '/webhooks/1?include_analytics=true'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.webhook.id).toBe(1);
      expect(body.webhook.analytics).toEqual(mockAnalytics);
    });

    test('should update webhook', async () => {
      const mockUpdatedWebhook = {
        id: 1,
        url: 'https://updated.example.com/webhook',
        events: ['api_key_created', 'rate_limit_exceeded'],
        is_active: true,
        timeout: 20000,
        description: 'Updated webhook',
        updated_at: '2024-01-01T12:00:00Z'
      };

      db.pool.query
        .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // Check existence
        .mockResolvedValueOnce({ rows: [mockUpdatedWebhook] }); // Update

      const response = await app.inject({
        method: 'PUT',
        url: '/webhooks/1',
        payload: {
          url: 'https://updated.example.com/webhook',
          events: ['api_key_created', 'rate_limit_exceeded'],
          timeout: 20000,
          description: 'Updated webhook'
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.webhook.url).toBe('https://updated.example.com/webhook');
      expect(body.webhook.timeout).toBe(20000);
    });

    test('should delete webhook', async () => {
      db.pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

      const response = await app.inject({
        method: 'DELETE',
        url: '/webhooks/1'
      });

      expect(response.statusCode).toBe(204);
    });

    test('should test webhook with custom payload', async () => {
      const mockWebhook = {
        id: 1,
        url: 'https://example.com/webhook',
        secret: 'test-secret',
        timeout: 10000
      };

      db.pool.query.mockResolvedValueOnce({ rows: [mockWebhook] });

      nock('https://example.com')
        .post('/webhook')
        .reply(200, { success: true });

      db.pool.query.mockResolvedValue({ rows: [] });

      const response = await app.inject({
        method: 'POST',
        url: '/webhooks/1/test',
        payload: {
          custom_payload: { test: 'data' }
        }
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should get webhook delivery history', async () => {
      const mockDeliveries = [
        {
          id: 1,
          event: 'api_key_created',
          status: 'success',
          attempt: 1,
          status_code: 200,
          response_time: 150,
          error_message: null,
          created_at: '2024-01-01T12:00:00Z'
        }
      ];

      db.pool.query
        .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // Check webhook exists
        .mockResolvedValueOnce({ rows: mockDeliveries }) // Get deliveries
        .mockResolvedValueOnce({ rows: [{ count: '1' }] }); // Get count

      const response = await app.inject({
        method: 'GET',
        url: '/webhooks/1/deliveries?limit=20&offset=0'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.deliveries).toEqual(mockDeliveries);
      expect(body.pagination.total).toBe(1);
    });

    test('should get webhook analytics', async () => {
      const mockAnalytics = {
        total_deliveries: 100,
        successful_deliveries: 95,
        failed_deliveries: 5,
        avg_response_time: 250,
        success_rate: 95.0
      };

      db.pool.query.mockResolvedValueOnce({ rows: [mockAnalytics] });

      const response = await app.inject({
        method: 'GET',
        url: '/webhooks/1/analytics?time_range=7d'
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.analytics).toEqual(mockAnalytics);
    });

    test('should handle webhook not found', async () => {
      db.pool.query.mockResolvedValueOnce({ rows: [] });

      const response = await app.inject({
        method: 'GET',
        url: '/webhooks/999'
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error).toBe('Webhook not found');
    });

    test('should validate webhook creation payload', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/webhooks',
        payload: {
          url: 'invalid-url',
          events: []
        }
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('Webhook Event Integration', () => {
    test('should trigger webhook on API key creation', async () => {
      const mockWebhooks = [
        {
          id: 1,
          tenant_id: 1,
          url: 'https://example.com/webhook',
          events: ['api_key_created'],
          secret: 'secret',
          timeout: 10000,
          failure_count: 0
        }
      ];

      db.pool.query.mockResolvedValueOnce({ rows: mockWebhooks });
      db.pool.query.mockResolvedValue({ rows: [] }); // For logging

      nock('https://example.com')
        .post('/webhook', (body) => {
          expect(body.event).toBe('api_key_created');
          expect(body.data.api_key_id).toBe(123);
          return true;
        })
        .reply(200, { success: true });

      // Simulate API key creation event
      await app.webhooks.trigger(1, 'api_key_created', {
        api_key_id: 123,
        name: 'Test API Key',
        permissions: ['read', 'write']
      });

      expect(nock.isDone()).toBe(true);
    });

    test('should trigger webhook on rate limit exceeded', async () => {
      const mockWebhooks = [
        {
          id: 1,
          tenant_id: 1,
          url: 'https://example.com/webhook',
          events: ['rate_limit_exceeded'],
          secret: 'secret',
          timeout: 10000,
          failure_count: 0
        }
      ];

      db.pool.query.mockResolvedValueOnce({ rows: mockWebhooks });
      db.pool.query.mockResolvedValue({ rows: [] }); // For logging

      nock('https://example.com')
        .post('/webhook', (body) => {
          expect(body.event).toBe('rate_limit_exceeded');
          expect(body.data.api_key_id).toBe(456);
          expect(body.data.limit).toBe(1000);
          return true;
        })
        .reply(200, { success: true });

      // Simulate rate limit exceeded event
      await app.webhooks.trigger(1, 'rate_limit_exceeded', {
        api_key_id: 456,
        limit: 1000,
        current_usage: 1001,
        window: '1h'
      });

      expect(nock.isDone()).toBe(true);
    });
  });
});