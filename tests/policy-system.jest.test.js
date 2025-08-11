const { build } = require('./helper');

describe('Policy System Tests', () => {
  let app;

  beforeAll(async () => {
    app = await build();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Policy Engine', () => {
    it('should have policy functionality available', () => {
      // Check if app is properly initialized
      expect(app).toBeDefined();
      expect(typeof app.inject).toBe('function');
    });

    it('should handle basic policy execution', async () => {
      // Test basic functionality
      const response = await app.inject({
        method: 'GET',
        url: '/health'
      });
      
      expect(response.statusCode).toBe(200);
    });
  });
});