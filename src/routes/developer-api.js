const fastify = require('fastify')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

/**
 * Developer API routes for self-service features
 * Handles developer registration, authentication, API key management,
 * subscription management, billing, and analytics
 */
async function developerApiRoutes(fastify, options) {
  // Authentication middleware
  const authenticate = async (request, reply) => {
    try {
      const token = request.headers.authorization?.replace('Bearer ', '')
      if (!token) {
        return reply.code(401).send({ error: 'Authentication required' })
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key')
      const user = await fastify.db.query(
        'SELECT * FROM users WHERE id = $1 AND role = $2',
        [decoded.userId, 'developer']
      )

      if (user.rows.length === 0) {
        return reply.code(401).send({ error: 'Invalid token' })
      }

      request.user = user.rows[0]
    } catch (error) {
      return reply.code(401).send({ error: 'Invalid token' })
    }
  }

  // Developer registration
  fastify.post('/api/developer/register', async (request, reply) => {
    const { name, email, password, company, useCase } = request.body

    try {
      // Check if user already exists
      const existingUser = await fastify.db.query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      )

      if (existingUser.rows.length > 0) {
        return reply.code(400).send({ error: 'User already exists' })
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 10)

      // Create user
      const userResult = await fastify.db.query(
        `INSERT INTO users (name, email, password_hash, role, created_at, updated_at) 
         VALUES ($1, $2, $3, 'developer', NOW(), NOW()) 
         RETURNING id, name, email, created_at`,
        [name, email, passwordHash]
      )

      const user = userResult.rows[0]

      // Create developer profile
      await fastify.db.query(
        `INSERT INTO developer_profiles (user_id, company, use_case, created_at) 
         VALUES ($1, $2, $3, NOW())`,
        [user.id, company, useCase]
      )

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      )

      reply.send({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.created_at
        },
        token
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Registration failed' })
    }
  })

  // Developer login
  fastify.post('/api/developer/login', async (request, reply) => {
    const { email, password } = request.body

    try {
      const userResult = await fastify.db.query(
        'SELECT * FROM users WHERE email = $1 AND role = $2',
        [email, 'developer']
      )

      if (userResult.rows.length === 0) {
        return reply.code(401).send({ error: 'Invalid credentials' })
      }

      const user = userResult.rows[0]
      const isValidPassword = await bcrypt.compare(password, user.password_hash)

      if (!isValidPassword) {
        return reply.code(401).send({ error: 'Invalid credentials' })
      }

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      )

      reply.send({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email
        },
        token
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Login failed' })
    }
  })

  // Get dashboard stats
  fastify.get('/api/developer/stats', { preHandler: authenticate }, async (request, reply) => {
    try {
      const userId = request.user.id

      // Get total requests this month
      const requestsResult = await fastify.db.query(
        `SELECT COUNT(*) as total_requests 
         FROM request_logs rl
         JOIN api_keys ak ON rl.api_key_id = ak.id
         WHERE ak.user_id = $1 
         AND rl.timestamp >= date_trunc('month', CURRENT_DATE)`,
        [userId]
      )

      // Get active API keys count
      const keysResult = await fastify.db.query(
        'SELECT COUNT(*) as active_keys FROM api_keys WHERE user_id = $1 AND is_active = true',
        [userId]
      )

      // Get current subscription
      const subscriptionResult = await fastify.db.query(
        `SELECT s.plan_name, s.usage_limit, ub.total_requests as monthly_usage
         FROM subscriptions s
         LEFT JOIN usage_billing ub ON s.user_id = ub.user_id 
           AND ub.period_start = date_trunc('month', CURRENT_DATE)
         WHERE s.user_id = $1 AND s.status = 'active'
         ORDER BY s.created_at DESC LIMIT 1`,
        [userId]
      )

      const subscription = subscriptionResult.rows[0] || {
        plan_name: 'Free',
        usage_limit: 1000,
        monthly_usage: 0
      }

      reply.send({
        totalRequests: parseInt(requestsResult.rows[0].total_requests),
        activeKeys: parseInt(keysResult.rows[0].active_keys),
        currentPlan: subscription.plan_name,
        monthlyUsage: parseInt(subscription.monthly_usage || 0),
        usageLimit: parseInt(subscription.usage_limit)
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch stats' })
    }
  })

  // Get API keys
  fastify.get('/api/developer/api-keys', { preHandler: authenticate }, async (request, reply) => {
    try {
      const userId = request.user.id

      const result = await fastify.db.query(
        `SELECT ak.*, 
                COUNT(rl.id) as usage_requests,
                COALESCE(MAX(rl.timestamp), ak.created_at) as last_used
         FROM api_keys ak
         LEFT JOIN request_logs rl ON ak.id = rl.api_key_id 
           AND rl.timestamp >= date_trunc('month', CURRENT_DATE)
         WHERE ak.user_id = $1
         GROUP BY ak.id
         ORDER BY ak.created_at DESC`,
        [userId]
      )

      const keys = result.rows.map(key => ({
        id: key.id,
        name: key.name,
        key: key.key_hash, // In production, don't return the actual key
        permissions: key.permissions || [],
        rateLimit: key.rate_limit,
        isActive: key.is_active,
        lastUsed: key.last_used,
        createdAt: key.created_at,
        expiresAt: key.expires_at,
        usage: {
          requests: parseInt(key.usage_requests || 0),
          limit: key.rate_limit
        }
      }))

      reply.send({ keys })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch API keys' })
    }
  })

  // Create API key
  fastify.post('/api/developer/api-keys', { preHandler: authenticate }, async (request, reply) => {
    const { name, permissions, rateLimit, expiresAt } = request.body
    const userId = request.user.id

    try {
      // Generate API key
      const keyValue = 'ak_' + require('crypto').randomBytes(32).toString('hex')
      const keyHash = await bcrypt.hash(keyValue, 10)

      const result = await fastify.db.query(
        `INSERT INTO api_keys (key_hash, name, user_id, permissions, rate_limit, expires_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         RETURNING id, name, created_at`,
        [keyHash, name, userId, JSON.stringify(permissions), rateLimit, expiresAt || null]
      )

      reply.send({
        success: true,
        key: {
          id: result.rows[0].id,
          name: result.rows[0].name,
          key: keyValue, // Only return the actual key on creation
          createdAt: result.rows[0].created_at
        }
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to create API key' })
    }
  })

  // Get analytics data
  fastify.get('/api/developer/analytics', { preHandler: authenticate }, async (request, reply) => {
    const { range = '7d', apiKey = 'all' } = request.query
    const userId = request.user.id

    try {
      let dateFilter = "rl.timestamp >= NOW() - INTERVAL '7 days'"
      
      switch (range) {
        case '1d':
          dateFilter = "rl.timestamp >= NOW() - INTERVAL '1 day'"
          break
        case '30d':
          dateFilter = "rl.timestamp >= NOW() - INTERVAL '30 days'"
          break
        case '90d':
          dateFilter = "rl.timestamp >= NOW() - INTERVAL '90 days'"
          break
      }

      let keyFilter = ''
      const params = [userId]
      
      if (apiKey !== 'all') {
        keyFilter = 'AND ak.id = $2'
        params.push(apiKey)
      }

      // Get total metrics
      const metricsResult = await fastify.db.query(
        `SELECT 
           COUNT(*) as total_requests,
           COUNT(CASE WHEN rl.status_code >= 200 AND rl.status_code < 300 THEN 1 END) as successful_requests,
           COUNT(CASE WHEN rl.status_code >= 400 THEN 1 END) as error_requests,
           AVG(rl.response_time) as avg_response_time
         FROM request_logs rl
         JOIN api_keys ak ON rl.api_key_id = ak.id
         WHERE ak.user_id = $1 AND ${dateFilter} ${keyFilter}`,
        params
      )

      // Get daily usage
      const dailyUsageResult = await fastify.db.query(
        `SELECT 
           DATE(rl.timestamp) as date,
           COUNT(*) as requests,
           COUNT(CASE WHEN rl.status_code >= 400 THEN 1 END) as errors,
           AVG(rl.response_time) as avg_response_time
         FROM request_logs rl
         JOIN api_keys ak ON rl.api_key_id = ak.id
         WHERE ak.user_id = $1 AND ${dateFilter} ${keyFilter}
         GROUP BY DATE(rl.timestamp)
         ORDER BY date`,
        params
      )

      // Get top endpoints
      const endpointsResult = await fastify.db.query(
        `SELECT 
           rl.endpoint,
           COUNT(*) as requests,
           (COUNT(*) * 100.0 / (SELECT COUNT(*) FROM request_logs rl2 
                                 JOIN api_keys ak2 ON rl2.api_key_id = ak2.id 
                                 WHERE ak2.user_id = $1 AND ${dateFilter} ${keyFilter})) as percentage
         FROM request_logs rl
         JOIN api_keys ak ON rl.api_key_id = ak.id
         WHERE ak.user_id = $1 AND ${dateFilter} ${keyFilter}
         GROUP BY rl.endpoint
         ORDER BY requests DESC
         LIMIT 10`,
        params
      )

      // Get status codes
      const statusCodesResult = await fastify.db.query(
        `SELECT 
           rl.status_code as code,
           COUNT(*) as count,
           (COUNT(*) * 100.0 / (SELECT COUNT(*) FROM request_logs rl2 
                                 JOIN api_keys ak2 ON rl2.api_key_id = ak2.id 
                                 WHERE ak2.user_id = $1 AND ${dateFilter} ${keyFilter})) as percentage
         FROM request_logs rl
         JOIN api_keys ak ON rl.api_key_id = ak.id
         WHERE ak.user_id = $1 AND ${dateFilter} ${keyFilter}
         GROUP BY rl.status_code
         ORDER BY count DESC`,
        params
      )

      const metrics = metricsResult.rows[0]

      reply.send({
        totalRequests: parseInt(metrics.total_requests),
        successfulRequests: parseInt(metrics.successful_requests),
        errorRequests: parseInt(metrics.error_requests),
        averageResponseTime: Math.round(parseFloat(metrics.avg_response_time || 0)),
        dailyUsage: dailyUsageResult.rows.map(row => ({
          date: row.date,
          requests: parseInt(row.requests),
          errors: parseInt(row.errors),
          avgResponseTime: Math.round(parseFloat(row.avg_response_time || 0))
        })),
        topEndpoints: endpointsResult.rows.map(row => ({
          endpoint: row.endpoint,
          requests: parseInt(row.requests),
          percentage: parseFloat(row.percentage)
        })),
        statusCodes: statusCodesResult.rows.map(row => ({
          code: parseInt(row.code),
          count: parseInt(row.count),
          percentage: parseFloat(row.percentage)
        }))
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch analytics' })
    }
  })

  // Get subscription info
  fastify.get('/api/developer/subscription', { preHandler: authenticate }, async (request, reply) => {
    try {
      const userId = request.user.id

      const result = await fastify.db.query(
        `SELECT s.*, ub.total_requests, ub.billable_requests
         FROM subscriptions s
         LEFT JOIN usage_billing ub ON s.user_id = ub.user_id 
           AND ub.period_start = date_trunc('month', CURRENT_DATE)
         WHERE s.user_id = $1 AND s.status = 'active'
         ORDER BY s.created_at DESC LIMIT 1`,
        [userId]
      )

      if (result.rows.length === 0) {
        return reply.send({ subscription: null })
      }

      const subscription = result.rows[0]

      reply.send({
        subscription: {
          id: subscription.id,
          planId: subscription.plan_id,
          status: subscription.status,
          currentPeriodStart: subscription.current_period_start,
          currentPeriodEnd: subscription.current_period_end,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
          usage: {
            requests: parseInt(subscription.total_requests || 0),
            limit: parseInt(subscription.usage_limit)
          }
        }
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch subscription' })
    }
  })

  // Get invoices
  fastify.get('/api/developer/invoices', { preHandler: authenticate }, async (request, reply) => {
    try {
      const userId = request.user.id

      const result = await fastify.db.query(
        `SELECT * FROM invoices 
         WHERE user_id = $1 
         ORDER BY created_at DESC`,
        [userId]
      )

      const invoices = result.rows.map(invoice => ({
        id: invoice.id,
        number: invoice.invoice_number,
        date: invoice.invoice_date,
        dueDate: invoice.due_date,
        amount: invoice.amount_cents,
        status: invoice.status,
        description: invoice.description,
        items: JSON.parse(invoice.line_items || '[]'),
        downloadUrl: invoice.pdf_url
      }))

      reply.send({ invoices })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch invoices' })
    }
  })

  // Get billing info
  fastify.get('/api/developer/billing', { preHandler: authenticate }, async (request, reply) => {
    try {
      const userId = request.user.id

      // Get next billing date from subscription
      const subscriptionResult = await fastify.db.query(
        'SELECT current_period_end FROM subscriptions WHERE user_id = $1 AND status = $2',
        [userId, 'active']
      )

      // Get current balance (unpaid invoices)
      const balanceResult = await fastify.db.query(
        `SELECT COALESCE(SUM(amount_cents), 0) as balance 
         FROM invoices 
         WHERE user_id = $1 AND status IN ('pending', 'overdue')`,
        [userId]
      )

      // Get total spent
      const spentResult = await fastify.db.query(
        `SELECT COALESCE(SUM(amount_cents), 0) as total_spent 
         FROM invoices 
         WHERE user_id = $1 AND status = 'paid'`,
        [userId]
      )

      // Get payment methods (mock data for now)
      const paymentMethods = [
        {
          id: '1',
          type: 'card',
          last4: '4242',
          brand: 'visa',
          expiryMonth: 12,
          expiryYear: 2025,
          isDefault: true
        }
      ]

      reply.send({
        nextBillingDate: subscriptionResult.rows[0]?.current_period_end || new Date(),
        currentBalance: parseInt(balanceResult.rows[0].balance),
        totalSpent: parseInt(spentResult.rows[0].total_spent),
        paymentMethods
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch billing info' })
    }
  })

  // Get profile
  fastify.get('/api/developer/profile', { preHandler: authenticate }, async (request, reply) => {
    try {
      const userId = request.user.id

      const result = await fastify.db.query(
        `SELECT u.*, dp.company 
         FROM users u
         LEFT JOIN developer_profiles dp ON u.id = dp.user_id
         WHERE u.id = $1`,
        [userId]
      )

      if (result.rows.length === 0) {
        return reply.code(404).send({ error: 'Profile not found' })
      }

      const user = result.rows[0]

      reply.send({
        profile: {
          id: user.id,
          name: user.name,
          email: user.email,
          company: user.company,
          createdAt: user.created_at,
          emailVerified: true // Assume verified for now
        }
      })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to fetch profile' })
    }
  })

  // Update profile
  fastify.put('/api/developer/profile', { preHandler: authenticate }, async (request, reply) => {
    const { name, company } = request.body
    const userId = request.user.id

    try {
      await fastify.db.query(
        'UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2',
        [name, userId]
      )

      await fastify.db.query(
        `INSERT INTO developer_profiles (user_id, company, updated_at) 
         VALUES ($1, $2, NOW())
         ON CONFLICT (user_id) 
         DO UPDATE SET company = $2, updated_at = NOW()`,
        [userId, company]
      )

      reply.send({ success: true })
    } catch (error) {
      fastify.log.error(error)
      reply.code(500).send({ error: 'Failed to update profile' })
    }
  })
}

module.exports = developerApiRoutes