const tap = require('tap')
const { build } = require('./helper')

tap.test('Developer Self-Service Features', async (t) => {
  const app = await build(t)
  let developerToken = null
  let apiKeyId = null
  let createdApiKey = null

  t.test('Developer Registration', async (t) => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/developer/register',
      payload: {
        name: 'John Developer',
        email: 'john@example.com',
        password: 'securepassword123',
        company: 'Tech Corp',
        useCase: 'Building mobile app integration'
      }
    })

    t.equal(response.statusCode, 200)
    const data = JSON.parse(response.body)
    t.ok(data.success)
    t.ok(data.token)
    t.equal(data.user.name, 'John Developer')
    t.equal(data.user.email, 'john@example.com')
    
    developerToken = data.token
  })

  t.test('Developer Login', async (t) => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/developer/login',
      payload: {
        email: 'john@example.com',
        password: 'securepassword123'
      }
    })

    t.equal(response.statusCode, 200)
    const data = JSON.parse(response.body)
    t.ok(data.success)
    t.ok(data.token)
    t.equal(data.user.email, 'john@example.com')
  })

  t.test('Get Dashboard Stats', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/stats',
      headers: {
        authorization: `Bearer ${developerToken}`
      }
    })

    t.equal(response.statusCode, 200)
    const data = JSON.parse(response.body)
    t.type(data.totalRequests, 'number')
    t.type(data.activeKeys, 'number')
    t.type(data.currentPlan, 'string')
    t.type(data.monthlyUsage, 'number')
    t.type(data.usageLimit, 'number')
  })

  t.test('API Key Management', async (t) => {
    t.test('Create API Key', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/developer/api-keys',
        headers: {
          authorization: `Bearer ${developerToken}`
        },
        payload: {
          name: 'Test Mobile App',
          permissions: ['read:users', 'write:users'],
          rateLimit: 1000,
          expiresAt: null
        }
      })

      t.equal(response.statusCode, 200)
      const data = JSON.parse(response.body)
      t.ok(data.success)
      t.ok(data.key.id)
      t.ok(data.key.key)
      t.equal(data.key.name, 'Test Mobile App')
      
      apiKeyId = data.key.id
      createdApiKey = data.key.key
    })

    t.test('List API Keys', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/developer/api-keys',
        headers: {
          authorization: `Bearer ${developerToken}`
        }
      })

      t.equal(response.statusCode, 200)
      const data = JSON.parse(response.body)
      t.ok(Array.isArray(data.keys))
      t.ok(data.keys.length > 0)
      
      const apiKey = data.keys.find(k => k.id === apiKeyId)
      t.ok(apiKey)
      t.equal(apiKey.name, 'Test Mobile App')
      t.ok(apiKey.isActive)
    })
  })

  t.test('Usage Analytics', async (t) => {
    // First, make some API calls to generate analytics data
    await app.inject({
      method: 'GET',
      url: '/user-management/users',
      headers: {
        'x-api-key': createdApiKey
      }
    })

    await app.inject({
      method: 'GET',
      url: '/user-management/users/1',
      headers: {
        'x-api-key': createdApiKey
      }
    })

    // Now get analytics
    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/analytics?range=7d',
      headers: {
        authorization: `Bearer ${developerToken}`
      }
    })

    t.equal(response.statusCode, 200)
    const data = JSON.parse(response.body)
    t.type(data.totalRequests, 'number')
    t.type(data.successfulRequests, 'number')
    t.type(data.errorRequests, 'number')
    t.type(data.averageResponseTime, 'number')
    t.ok(Array.isArray(data.dailyUsage))
    t.ok(Array.isArray(data.topEndpoints))
    t.ok(Array.isArray(data.statusCodes))
  })

  t.test('Subscription Management', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/subscription',
      headers: {
        authorization: `Bearer ${developerToken}`
      }
    })

    t.equal(response.statusCode, 200)
    const data = JSON.parse(response.body)
    
    if (data.subscription) {
      t.ok(data.subscription.id)
      t.ok(data.subscription.planId)
      t.ok(data.subscription.status)
      t.ok(data.subscription.usage)
    }
  })

  t.test('Billing and Invoices', async (t) => {
    t.test('Get Invoices', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/developer/invoices',
        headers: {
          authorization: `Bearer ${developerToken}`
        }
      })

      t.equal(response.statusCode, 200)
      const data = JSON.parse(response.body)
      t.ok(Array.isArray(data.invoices))
    })

    t.test('Get Billing Info', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/developer/billing',
        headers: {
          authorization: `Bearer ${developerToken}`
        }
      })

      t.equal(response.statusCode, 200)
      const data = JSON.parse(response.body)
      t.ok(data.nextBillingDate)
      t.type(data.currentBalance, 'number')
      t.type(data.totalSpent, 'number')
      t.ok(Array.isArray(data.paymentMethods))
    })
  })

  t.test('Profile Management', async (t) => {
    t.test('Get Profile', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/developer/profile',
        headers: {
          authorization: `Bearer ${developerToken}`
        }
      })

      t.equal(response.statusCode, 200)
      const data = JSON.parse(response.body)
      t.ok(data.profile)
      t.equal(data.profile.name, 'John Developer')
      t.equal(data.profile.email, 'john@example.com')
      t.equal(data.profile.company, 'Tech Corp')
    })

    t.test('Update Profile', async (t) => {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/developer/profile',
        headers: {
          authorization: `Bearer ${developerToken}`
        },
        payload: {
          name: 'John Updated Developer',
          company: 'Updated Tech Corp'
        }
      })

      t.equal(response.statusCode, 200)
      const data = JSON.parse(response.body)
      t.ok(data.success)

      // Verify the update
      const getResponse = await app.inject({
        method: 'GET',
        url: '/api/developer/profile',
        headers: {
          authorization: `Bearer ${developerToken}`
        }
      })

      const profileData = JSON.parse(getResponse.body)
      t.equal(profileData.profile.name, 'John Updated Developer')
      t.equal(profileData.profile.company, 'Updated Tech Corp')
    })
  })

  t.test('Authentication Edge Cases', async (t) => {
    t.test('Access without token should fail', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/developer/stats'
      })

      t.equal(response.statusCode, 401)
    })

    t.test('Access with invalid token should fail', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/developer/stats',
        headers: {
          authorization: 'Bearer invalid-token'
        }
      })

      t.equal(response.statusCode, 401)
    })

    t.test('Duplicate registration should fail', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/developer/register',
        payload: {
          name: 'Another Developer',
          email: 'john@example.com', // Same email
          password: 'anotherpassword',
          company: 'Another Corp',
          useCase: 'Another use case'
        }
      })

      t.equal(response.statusCode, 400)
      const data = JSON.parse(response.body)
      t.match(data.error, /already exists/i)
    })

    t.test('Login with wrong password should fail', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/developer/login',
        payload: {
          email: 'john@example.com',
          password: 'wrongpassword'
        }
      })

      t.equal(response.statusCode, 401)
      const data = JSON.parse(response.body)
      t.match(data.error, /invalid credentials/i)
    })
  })

  t.test('API Key Usage Tracking', async (t) => {
    // Make several API calls with the created key
    const endpoints = [
      '/user-management/users',
      '/user-management/users/1',
      '/user-management/users/2',
      '/order-management/orders'
    ]

    for (const endpoint of endpoints) {
      await app.inject({
        method: 'GET',
        url: endpoint,
        headers: {
          'x-api-key': createdApiKey
        }
      })
    }

    // Check that usage is tracked
    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/api-keys',
      headers: {
        authorization: `Bearer ${developerToken}`
      }
    })

    t.equal(response.statusCode, 200)
    const data = JSON.parse(response.body)
    const apiKey = data.keys.find(k => k.id === apiKeyId)
    t.ok(apiKey)
    t.ok(apiKey.usage.requests >= endpoints.length)
  })

  t.test('Rate Limiting Integration', async (t) => {
    // Create an API key with very low rate limit for testing
    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/developer/api-keys',
      headers: {
        authorization: `Bearer ${developerToken}`
      },
      payload: {
        name: 'Rate Limited Key',
        permissions: ['read:users'],
        rateLimit: 2, // Very low limit
        expiresAt: null
      }
    })

    const limitedKey = JSON.parse(createResponse.body).key.key

    // Make requests up to the limit
    let successCount = 0
    let rateLimitedCount = 0

    for (let i = 0; i < 5; i++) {
      const response = await app.inject({
        method: 'GET',
        url: '/user-management/users',
        headers: {
          'x-api-key': limitedKey
        }
      })

      if (response.statusCode === 200) {
        successCount++
      } else if (response.statusCode === 429) {
        rateLimitedCount++
      }
    }

    t.ok(successCount > 0, 'Some requests should succeed')
    t.ok(rateLimitedCount > 0, 'Some requests should be rate limited')
  })

  t.test('End-to-End Developer Workflow', async (t) => {
    // This test simulates a complete developer workflow
    
    // 1. Register new developer
    const registerResponse = await app.inject({
      method: 'POST',
      url: '/api/developer/register',
      payload: {
        name: 'Workflow Developer',
        email: 'workflow@example.com',
        password: 'workflowpass123',
        company: 'Workflow Corp',
        useCase: 'E2E testing workflow'
      }
    })

    t.equal(registerResponse.statusCode, 200)
    const { token } = JSON.parse(registerResponse.body)

    // 2. Create API key
    const keyResponse = await app.inject({
      method: 'POST',
      url: '/api/developer/api-keys',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Workflow API Key',
        permissions: ['read:users', 'read:orders'],
        rateLimit: 1000
      }
    })

    const { key } = JSON.parse(keyResponse.body).key

    // 3. Use API key to make requests
    const apiResponse = await app.inject({
      method: 'GET',
      url: '/user-management/users',
      headers: { 'x-api-key': key }
    })

    t.equal(apiResponse.statusCode, 200)

    // 4. Check analytics
    const analyticsResponse = await app.inject({
      method: 'GET',
      url: '/api/developer/analytics',
      headers: { authorization: `Bearer ${token}` }
    })

    t.equal(analyticsResponse.statusCode, 200)
    const analytics = JSON.parse(analyticsResponse.body)
    t.ok(analytics.totalRequests >= 1)

    // 5. Update profile
    const profileResponse = await app.inject({
      method: 'PUT',
      url: '/api/developer/profile',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Updated Workflow Developer',
        company: 'Updated Workflow Corp'
      }
    })

    t.equal(profileResponse.statusCode, 200)

    // 6. Verify all data is consistent
    const statsResponse = await app.inject({
      method: 'GET',
      url: '/api/developer/stats',
      headers: { authorization: `Bearer ${token}` }
    })

    const stats = JSON.parse(statsResponse.body)
    t.equal(stats.activeKeys, 1)
    t.ok(stats.totalRequests >= 1)
  })
})

tap.test('Developer Portal Frontend Integration', async (t) => {
  // These tests would typically be run with a browser automation tool
  // For now, we'll test that the API endpoints return the expected data structure
  
  const app = await build(t)
  
  // Create a test developer
  const registerResponse = await app.inject({
    method: 'POST',
    url: '/api/developer/register',
    payload: {
      name: 'Frontend Test Developer',
      email: 'frontend@example.com',
      password: 'frontendpass123',
      company: 'Frontend Corp',
      useCase: 'Frontend integration testing'
    }
  })

  const { token } = JSON.parse(registerResponse.body)

  t.test('Dashboard data structure', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/stats',
      headers: { authorization: `Bearer ${token}` }
    })

    const data = JSON.parse(response.body)
    
    // Verify the data structure matches what the frontend expects
    t.ok(typeof data.totalRequests === 'number')
    t.ok(typeof data.activeKeys === 'number')
    t.ok(typeof data.currentPlan === 'string')
    t.ok(typeof data.monthlyUsage === 'number')
    t.ok(typeof data.usageLimit === 'number')
  })

  t.test('API Keys data structure', async (t) => {
    // Create a key first
    await app.inject({
      method: 'POST',
      url: '/api/developer/api-keys',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Frontend Test Key',
        permissions: ['read:users'],
        rateLimit: 1000
      }
    })

    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/api-keys',
      headers: { authorization: `Bearer ${token}` }
    })

    const data = JSON.parse(response.body)
    t.ok(Array.isArray(data.keys))
    
    if (data.keys.length > 0) {
      const key = data.keys[0]
      t.ok(typeof key.id === 'string' || typeof key.id === 'number')
      t.ok(typeof key.name === 'string')
      t.ok(typeof key.isActive === 'boolean')
      t.ok(Array.isArray(key.permissions))
      t.ok(typeof key.rateLimit === 'number')
      t.ok(key.usage && typeof key.usage.requests === 'number')
    }
  })

  t.test('Analytics data structure', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/developer/analytics',
      headers: { authorization: `Bearer ${token}` }
    })

    const data = JSON.parse(response.body)
    t.ok(typeof data.totalRequests === 'number')
    t.ok(typeof data.successfulRequests === 'number')
    t.ok(typeof data.errorRequests === 'number')
    t.ok(typeof data.averageResponseTime === 'number')
    t.ok(Array.isArray(data.dailyUsage))
    t.ok(Array.isArray(data.topEndpoints))
    t.ok(Array.isArray(data.statusCodes))
  })
})