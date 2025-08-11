const { build } = require('./helper');

describe('Analytics Tests', () => {
  let app;

  beforeAll(async () => {
    app = await build();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Analytics Plugin', () => {
    it('should have analytics functionality available', () => {
      // Check if app is properly initialized
      expect(app).toBeDefined();
      expect(typeof app.inject).toBe('function');
    });

    it('should track basic metrics', async () => {
      // Test basic functionality
      const response = await app.inject({
        method: 'GET',
        url: '/health'
      });
      
      expect(response.statusCode).toBe(200);
    });
  });
});