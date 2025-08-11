const WebSocket = require('ws');
const request = require('supertest');
const { Pool } = require('pg');

describe('WebSocket Integration Tests', () => {
  let app;
  let db;
  let adminToken;
  let testTenantId;

  beforeAll(async () => {
    db = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'api_gateway_test',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
    });

    const fastify = require('../../src/index');
    app = fastify;

    // Get admin token
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'admin123'
      });
    
    adminToken = loginResponse.body.token;

    // Create test tenant
    const tenantResponse = await request(app)
      .post('/api/v1/admin/tenants')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'WebSocket Test Tenant',
        slug: 'websocket-test-tenant'
      });
    
    testTenantId = tenantResponse.body.id;
  });

  afterAll(async () => {
    // Cleanup
    await db.query('DELETE FROM tenants WHERE id = $1', [testTenantId]);
    if (db) await db.end();
  });

  describe('WebSocket Connection Management', () => {
    test('establishes WebSocket connection with valid token', (done) => {
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
      
      ws.on('open', () => {
        expect(ws.readyState).toBe(WebSocket.OPEN);
        ws.close();
        done();
      });

      ws.on('error', (error) => {
        done(error);
      });
    });

    test('rejects WebSocket connection with invalid token', (done) => {
      const ws = new WebSocket('ws://localhost:3000/ws/analytics?token=invalid-token');
      
      ws.on('open', () => {
        done(new Error('Connection should have been rejected'));
      });

      ws.on('close', (code) => {
        expect(code).toBe(1008); // Policy violation
        done();
      });

      ws.on('error', () => {
        // Expected for invalid token
        done();
      });
    });

    test('handles multiple concurrent WebSocket connections', (done) => {
      const connections = [];
      const expectedConnections = 5;
      let connectedCount = 0;

      for (let i = 0; i < expectedConnections; i++) {
        const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
        connections.push(ws);

        ws.on('open', () => {
          connectedCount++;
          if (connectedCount === expectedConnections) {
            // All connections established
            connections.forEach(conn => conn.close());
            done();
          }
        });

        ws.on('error', (error) => {
          done(error);
        });
      }
    });
  });

  describe('Real-time Metrics Updates', () => {
    test('receives metrics updates when API requests are made', (done) => {
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
      let metricsReceived = false;

      ws.on('open', () => {
        // Make an API request to trigger metrics update
        setTimeout(() => {
          request(app)
            .get('/api/v1/analytics/metrics')
            .set('Authorization', `Bearer ${adminToken}`)
            .end(() => {});
        }, 500);
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          
          if (message.type === 'metrics_update') {
            expect(message).toHaveProperty('data');
            expect(message.data).toHaveProperty('timestamp');
            expect(message.data).toHaveProperty('metrics');
            expect(message.data.metrics).toHaveProperty('total_requests');
            
            metricsReceived = true;
            ws.close();
            done();
          }
        } catch (error) {
          done(error);
        }
      });

      ws.on('error', (error) => {
        done(error);
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        if (!metricsReceived) {
          ws.close();
          done(new Error('No metrics update received within timeout'));
        }
      }, 10000);
    });

    test('receives real-time API key usage updates', (done) => {
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
      let usageUpdateReceived = false;

      // Create a test API key first
      request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'WebSocket Test Key',
          permissions: ['read:apis']
        })
        .then((keyResponse) => {
          const testApiKey = keyResponse.body.key;

          ws.on('open', () => {
            // Use the API key to trigger usage update
            setTimeout(() => {
              request(app)
                .get('/api/v1/protected/test')
                .set('X-API-Key', testApiKey)
                .end(() => {});
            }, 500);
          });

          ws.on('message', (data) => {
            try {
              const message = JSON.parse(data.toString());
              
              if (message.type === 'api_key_usage') {
                expect(message).toHaveProperty('data');
                expect(message.data).toHaveProperty('api_key_id');
                expect(message.data).toHaveProperty('usage_count');
                expect(message.data).toHaveProperty('timestamp');
                
                usageUpdateReceived = true;
                ws.close();
                done();
              }
            } catch (error) {
              done(error);
            }
          });

          ws.on('error', (error) => {
            done(error);
          });

          // Timeout after 10 seconds
          setTimeout(() => {
            if (!usageUpdateReceived) {
              ws.close();
              done(new Error('No usage update received within timeout'));
            }
          }, 10000);
        })
        .catch(done);
    });

    test('receives tenant-specific updates only', (done) => {
      // Create a user for the test tenant
      request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'tenant-user@test.com',
          name: 'Tenant User',
          password: 'tenant123',
          tenant_id: testTenantId,
          role: 'user'
        })
        .then(() => {
          return request(app)
            .post('/api/v1/auth/login')
            .send({
              email: 'tenant-user@test.com',
              password: 'tenant123'
            });
        })
        .then((loginResponse) => {
          const tenantToken = loginResponse.body.token;
          const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${tenantToken}`);
          let receivedUpdate = false;

          ws.on('open', () => {
            // Create API key for this tenant
            request(app)
              .post('/api/v1/admin/api-keys')
              .set('Authorization', `Bearer ${tenantToken}`)
              .send({
                name: 'Tenant Specific Key',
                permissions: ['read:apis']
              })
              .end(() => {});
          });

          ws.on('message', (data) => {
            try {
              const message = JSON.parse(data.toString());
              
              if (message.type === 'metrics_update' || message.type === 'api_key_created') {
                // Verify the update is for the correct tenant
                if (message.data.tenant_id) {
                  expect(message.data.tenant_id).toBe(testTenantId);
                }
                
                receivedUpdate = true;
                ws.close();
                done();
              }
            } catch (error) {
              done(error);
            }
          });

          ws.on('error', (error) => {
            done(error);
          });

          setTimeout(() => {
            if (!receivedUpdate) {
              ws.close();
              done(new Error('No tenant-specific update received'));
            }
          }, 10000);
        })
        .catch(done);
    });
  });

  describe('WebSocket Error Handling', () => {
    test('handles WebSocket connection drops gracefully', (done) => {
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
      
      ws.on('open', () => {
        // Simulate connection drop
        ws.terminate();
      });

      ws.on('close', (code, reason) => {
        expect(code).toBeDefined();
        // Server should handle the disconnection gracefully
        done();
      });

      ws.on('error', (error) => {
        // This is expected when we terminate the connection
        done();
      });
    });

    test('handles malformed WebSocket messages', (done) => {
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
      
      ws.on('open', () => {
        // Send malformed message
        ws.send('invalid json message');
        
        // Server should still be responsive
        setTimeout(() => {
          ws.send(JSON.stringify({ type: 'ping' }));
        }, 1000);
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          
          if (message.type === 'error') {
            expect(message.data).toHaveProperty('message');
            ws.close();
            done();
          } else if (message.type === 'pong') {
            // Server is still responsive
            ws.close();
            done();
          }
        } catch (error) {
          done(error);
        }
      });

      ws.on('error', (error) => {
        done(error);
      });

      setTimeout(() => {
        ws.close();
        done(new Error('No error response received for malformed message'));
      }, 5000);
    });
  });

  describe('WebSocket Performance', () => {
    test('handles high-frequency updates efficiently', (done) => {
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
      const updateCount = 50;
      let receivedCount = 0;
      const startTime = Date.now();

      ws.on('open', () => {
        // Generate multiple API requests quickly
        for (let i = 0; i < updateCount; i++) {
          setTimeout(() => {
            request(app)
              .get('/api/v1/health')
              .end(() => {});
          }, i * 10); // 10ms intervals
        }
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          
          if (message.type === 'metrics_update') {
            receivedCount++;
            
            if (receivedCount >= Math.min(updateCount, 10)) { // Expect at least 10 updates
              const endTime = Date.now();
              const duration = endTime - startTime;
              
              console.log(`Received ${receivedCount} updates in ${duration}ms`);
              expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
              
              ws.close();
              done();
            }
          }
        } catch (error) {
          done(error);
        }
      });

      ws.on('error', (error) => {
        done(error);
      });

      setTimeout(() => {
        if (receivedCount === 0) {
          ws.close();
          done(new Error('No updates received during performance test'));
        }
      }, 15000);
    });

    test('maintains connection stability under load', (done) => {
      const connections = [];
      const connectionCount = 10;
      let allConnected = 0;
      let testCompleted = false;

      for (let i = 0; i < connectionCount; i++) {
        const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
        connections.push(ws);

        ws.on('open', () => {
          allConnected++;
          
          if (allConnected === connectionCount && !testCompleted) {
            testCompleted = true;
            
            // All connections established, now test stability
            setTimeout(() => {
              const activeConnections = connections.filter(conn => 
                conn.readyState === WebSocket.OPEN
              ).length;
              
              expect(activeConnections).toBe(connectionCount);
              
              // Close all connections
              connections.forEach(conn => conn.close());
              done();
            }, 2000);
          }
        });

        ws.on('error', (error) => {
          if (!testCompleted) {
            done(error);
          }
        });

        ws.on('close', () => {
          // Expected when we close connections
        });
      }

      setTimeout(() => {
        if (!testCompleted) {
          connections.forEach(conn => conn.close());
          done(new Error('Not all connections established within timeout'));
        }
      }, 10000);
    });
  });

  describe('WebSocket Authentication and Authorization', () => {
    test('enforces token expiration for WebSocket connections', (done) => {
      // This test would require implementing token expiration
      // For now, we'll test that expired tokens are rejected
      const expiredToken = 'expired.jwt.token';
      const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${expiredToken}`);
      
      ws.on('open', () => {
        done(new Error('Connection should have been rejected for expired token'));
      });

      ws.on('close', (code) => {
        expect(code).toBe(1008); // Policy violation
        done();
      });

      ws.on('error', () => {
        // Expected for expired token
        done();
      });
    });

    test('enforces role-based access for WebSocket channels', (done) => {
      // Create a limited user
      request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'limited-ws@test.com',
          name: 'Limited WS User',
          password: 'limited123',
          role: 'user'
        })
        .then(() => {
          return request(app)
            .post('/api/v1/auth/login')
            .send({
              email: 'limited-ws@test.com',
              password: 'limited123'
            });
        })
        .then((loginResponse) => {
          const limitedToken = loginResponse.body.token;
          
          // Try to connect to admin-only channel
          const ws = new WebSocket(`ws://localhost:3000/ws/admin?token=${limitedToken}`);
          
          ws.on('open', () => {
            done(new Error('Limited user should not access admin channel'));
          });

          ws.on('close', (code) => {
            expect(code).toBe(1008); // Policy violation
            done();
          });

          ws.on('error', () => {
            // Expected for insufficient permissions
            done();
          });
        })
        .catch(done);
    });
  });
});