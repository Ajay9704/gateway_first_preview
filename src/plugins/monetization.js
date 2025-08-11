const fp = require('fastify-plugin');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

async function monetizationPlugin(fastify, options) {

    // Monetization utilities
    fastify.decorate('monetization', {
        // Track API usage for billing with enhanced aggregation
        async trackUsage(apiKeyId, tenantId, endpoint, cost = 1) {
            try {
                const now = new Date();
                const today = now.toISOString().split('T')[0];
                const currentHour = now.getHours();

                // Update hourly aggregation for real-time analytics
                await fastify.db.pool.query(`
                    INSERT INTO usage_aggregations (tenant_id, api_key_id, aggregation_date, aggregation_hour, request_count, billable_request_count)
                    VALUES ($1, $2, $3, $4, 1, $5)
                    ON CONFLICT (tenant_id, api_key_id, aggregation_date, aggregation_hour)
                    DO UPDATE SET 
                        request_count = usage_aggregations.request_count + 1,
                        billable_request_count = usage_aggregations.billable_request_count + $5,
                        updated_at = CURRENT_TIMESTAMP
                `, [tenantId, apiKeyId, today, currentHour, cost]);

                // Update daily billing record
                await fastify.db.pool.query(`
                    INSERT INTO usage_billing (tenant_id, billing_period_start, billing_period_end, total_requests, billable_requests)
                    VALUES ($1, $2, $2, 1, $3)
                    ON CONFLICT (tenant_id, billing_period_start, billing_period_end)
                    DO UPDATE SET 
                        total_requests = usage_billing.total_requests + 1,
                        billable_requests = usage_billing.billable_requests + $3,
                        updated_at = CURRENT_TIMESTAMP
                `, [tenantId, today, cost]);

                // Check if usage limits exceeded
                await this.checkUsageLimits(tenantId);

            } catch (error) {
                fastify.log.error('Failed to track usage:', error);
            }
        },

        // Check usage limits and trigger alerts
        async checkUsageLimits(tenantId) {
            try {
                // Get tenant plan and limits
                const tenantResult = await fastify.db.pool.query(
                    'SELECT plan, rate_limit_per_minute FROM tenants WHERE id = $1',
                    [tenantId]
                );

                if (tenantResult.rows.length === 0) return;

                const tenant = tenantResult.rows[0];
                const planLimits = this.getPlanLimits(tenant.plan);

                // Get current month usage
                const startOfMonth = new Date();
                startOfMonth.setDate(1);
                startOfMonth.setHours(0, 0, 0, 0);

                const usageResult = await fastify.db.pool.query(`
          SELECT SUM(total_requests) as monthly_requests
          FROM usage_billing
          WHERE tenant_id = $1 AND period_start >= $2
        `, [tenantId, startOfMonth.toISOString().split('T')[0]]);

                const monthlyRequests = parseInt(usageResult.rows[0]?.monthly_requests || 0);

                // Check if approaching or exceeding limits
                const usagePercentage = (monthlyRequests / planLimits.requests_per_month) * 100;

                if (usagePercentage >= 90) {
                    await fastify.webhooks.trigger(tenantId, 'usage_limit_warning', {
                        current_usage: monthlyRequests,
                        limit: planLimits.requests_per_month,
                        percentage: usagePercentage,
                        plan: tenant.plan
                    });
                }

                if (monthlyRequests >= planLimits.requests_per_month) {
                    await fastify.webhooks.trigger(tenantId, 'usage_limit_exceeded', {
                        current_usage: monthlyRequests,
                        limit: planLimits.requests_per_month,
                        plan: tenant.plan
                    });
                }

            } catch (error) {
                fastify.log.error('Failed to check usage limits:', error);
            }
        },

        // Get plan limits
        getPlanLimits(plan) {
            const plans = {
                free: {
                    requests_per_month: 10000,
                    rate_limit: 100,
                    price_cents: 0
                },
                pro: {
                    requests_per_month: 100000,
                    rate_limit: 1000,
                    price_cents: 2900
                },
                enterprise: {
                    requests_per_month: 1000000,
                    rate_limit: 5000,
                    price_cents: 9900
                }
            };

            return plans[plan] || plans.free;
        },

        // Calculate monthly bill with subscription integration
        async calculateBill(tenantId, month, year) {
            try {
                const startDate = new Date(year, month - 1, 1);
                const endDate = new Date(year, month, 0);

                // Get subscription and usage data
                const subscriptionResult = await fastify.db.pool.query(`
                    SELECT s.*, sp.name as plan_name, sp.price_cents, sp.requests_included, sp.overage_price_cents
                    FROM subscriptions s
                    JOIN subscription_plans sp ON s.plan_id = sp.id
                    WHERE s.tenant_id = $1 AND s.status = 'active'
                `, [tenantId]);

                if (subscriptionResult.rows.length === 0) {
                    throw new Error('No active subscription found');
                }

                const subscription = subscriptionResult.rows[0];

                const usageResult = await fastify.db.pool.query(`
                    SELECT 
                        SUM(total_requests) as total_requests,
                        SUM(billable_requests) as billable_requests
                    FROM usage_billing
                    WHERE tenant_id = $1 AND billing_period_start BETWEEN $2 AND $3
                `, [tenantId, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]);

                const totalRequests = parseInt(usageResult.rows[0]?.total_requests || 0);
                const billableRequests = parseInt(usageResult.rows[0]?.billable_requests || 0);

                // Calculate overage
                const includedRequests = subscription.requests_included;
                const overageRequests = Math.max(0, billableRequests - includedRequests);
                const overageCostCents = overageRequests * subscription.overage_price_cents;

                const totalCostCents = subscription.price_cents + overageCostCents;

                return {
                    tenant_id: tenantId,
                    subscription_id: subscription.id,
                    plan: subscription.plan_name,
                    period: { month, year, start_date: startDate, end_date: endDate },
                    usage: {
                        total_requests: totalRequests,
                        billable_requests: billableRequests,
                        included_requests: includedRequests,
                        overage_requests: overageRequests
                    },
                    costs: {
                        base_cost_cents: subscription.price_cents,
                        overage_cost_cents: overageCostCents,
                        total_cost_cents: totalCostCents
                    }
                };

            } catch (error) {
                fastify.log.error('Failed to calculate bill:', error);
                throw error;
            }
        },

        // Stripe Customer Management
        async createStripeCustomer(tenantId, email, name, metadata = {}) {
            try {
                const customer = await stripe.customers.create({
                    email,
                    name,
                    metadata: { tenant_id: tenantId.toString(), ...metadata }
                });

                // Store customer profile in database
                await fastify.db.pool.query(`
                    INSERT INTO customer_billing_profiles (tenant_id, stripe_customer_id, billing_email, company_name)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (tenant_id) DO UPDATE SET
                        stripe_customer_id = $2,
                        billing_email = $3,
                        company_name = $4,
                        updated_at = CURRENT_TIMESTAMP
                `, [tenantId, customer.id, email, name]);

                return customer;
            } catch (error) {
                fastify.log.error('Failed to create Stripe customer:', error);
                throw error;
            }
        },

        // Subscription Management
        async createSubscription(tenantId, planId, paymentMethodId, trialDays = 0) {
            try {
                // Get customer and plan details
                const customerResult = await fastify.db.pool.query(
                    'SELECT stripe_customer_id FROM customer_billing_profiles WHERE tenant_id = $1',
                    [tenantId]
                );

                if (customerResult.rows.length === 0) {
                    throw new Error('Customer billing profile not found');
                }

                const planResult = await fastify.db.pool.query(
                    'SELECT * FROM subscription_plans WHERE id = $1',
                    [planId]
                );

                if (planResult.rows.length === 0) {
                    throw new Error('Subscription plan not found');
                }

                const customer = customerResult.rows[0];
                const plan = planResult.rows[0];

                // Attach payment method to customer
                if (paymentMethodId) {
                    await stripe.paymentMethods.attach(paymentMethodId, {
                        customer: customer.stripe_customer_id,
                    });

                    await stripe.customers.update(customer.stripe_customer_id, {
                        invoice_settings: {
                            default_payment_method: paymentMethodId,
                        },
                    });
                }

                // Create Stripe subscription
                const subscriptionParams = {
                    customer: customer.stripe_customer_id,
                    items: [{ price: plan.stripe_price_id }],
                    expand: ['latest_invoice.payment_intent'],
                };

                if (trialDays > 0) {
                    subscriptionParams.trial_period_days = trialDays;
                }

                const stripeSubscription = await stripe.subscriptions.create(subscriptionParams);

                // Store subscription in database
                const dbSubscription = await fastify.db.pool.query(`
                    INSERT INTO subscriptions (tenant_id, plan_id, stripe_subscription_id, status, current_period_start, current_period_end, trial_start, trial_end)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                    RETURNING *
                `, [
                    tenantId,
                    planId,
                    stripeSubscription.id,
                    stripeSubscription.status,
                    new Date(stripeSubscription.current_period_start * 1000),
                    new Date(stripeSubscription.current_period_end * 1000),
                    stripeSubscription.trial_start ? new Date(stripeSubscription.trial_start * 1000) : null,
                    stripeSubscription.trial_end ? new Date(stripeSubscription.trial_end * 1000) : null
                ]);

                return {
                    subscription: dbSubscription.rows[0],
                    stripe_subscription: stripeSubscription
                };

            } catch (error) {
                fastify.log.error('Failed to create subscription:', error);
                throw error;
            }
        },

        // Invoice Generation
        async generateInvoice(tenantId, billingPeriodStart, billingPeriodEnd) {
            try {
                // Calculate bill for the period
                const startDate = new Date(billingPeriodStart);
                const endDate = new Date(billingPeriodEnd);
                const month = startDate.getMonth() + 1;
                const year = startDate.getFullYear();

                const bill = await this.calculateBill(tenantId, month, year);

                // Generate invoice number
                const invoiceNumber = `INV-${tenantId}-${year}${month.toString().padStart(2, '0')}-${Date.now()}`;

                // Create invoice record
                const invoiceResult = await fastify.db.pool.query(`
                    INSERT INTO invoices (tenant_id, subscription_id, invoice_number, status, subtotal_cents, total_cents, amount_due_cents, billing_period_start, billing_period_end, due_date)
                    VALUES ($1, $2, $3, 'draft', $4, $4, $4, $5, $6, $7)
                    RETURNING *
                `, [
                    tenantId,
                    bill.subscription_id,
                    invoiceNumber,
                    bill.costs.total_cost_cents,
                    billingPeriodStart,
                    billingPeriodEnd,
                    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
                ]);

                const invoice = invoiceResult.rows[0];

                // Create line items
                const lineItems = [];

                // Base subscription cost
                if (bill.costs.base_cost_cents > 0) {
                    await fastify.db.pool.query(`
                        INSERT INTO invoice_line_items (invoice_id, description, quantity, unit_price_cents, total_cents, item_type)
                        VALUES ($1, $2, 1, $3, $3, 'subscription')
                    `, [invoice.id, `${bill.plan} Plan - ${month}/${year}`, bill.costs.base_cost_cents, bill.costs.base_cost_cents]);

                    lineItems.push({
                        description: `${bill.plan} Plan - ${month}/${year}`,
                        amount: bill.costs.base_cost_cents
                    });
                }

                // Overage charges
                if (bill.costs.overage_cost_cents > 0) {
                    await fastify.db.pool.query(`
                        INSERT INTO invoice_line_items (invoice_id, description, quantity, unit_price_cents, total_cents, item_type)
                        VALUES ($1, $2, $3, 1, $4, 'overage')
                    `, [
                        invoice.id,
                        `Overage charges (${bill.usage.overage_requests} requests)`,
                        bill.usage.overage_requests,
                        bill.costs.overage_cost_cents
                    ]);

                    lineItems.push({
                        description: `Overage charges (${bill.usage.overage_requests} requests)`,
                        amount: bill.costs.overage_cost_cents
                    });
                }

                return {
                    invoice,
                    bill,
                    line_items: lineItems
                };

            } catch (error) {
                fastify.log.error('Failed to generate invoice:', error);
                throw error;
            }
        },

        // Payment Processing
        async processPayment(invoiceId, paymentMethodId) {
            try {
                const invoiceResult = await fastify.db.pool.query(
                    'SELECT * FROM invoices WHERE id = $1',
                    [invoiceId]
                );

                if (invoiceResult.rows.length === 0) {
                    throw new Error('Invoice not found');
                }

                const invoice = invoiceResult.rows[0];

                // Get customer information
                const customerResult = await fastify.db.pool.query(
                    'SELECT stripe_customer_id FROM customer_billing_profiles WHERE tenant_id = $1',
                    [invoice.tenant_id]
                );

                if (customerResult.rows.length === 0) {
                    throw new Error('Customer not found');
                }

                const customer = customerResult.rows[0];

                // Create payment intent
                const paymentIntent = await stripe.paymentIntents.create({
                    amount: invoice.total_cents,
                    currency: invoice.currency.toLowerCase(),
                    customer: customer.stripe_customer_id,
                    payment_method: paymentMethodId,
                    confirmation_method: 'manual',
                    confirm: true,
                    metadata: {
                        invoice_id: invoiceId.toString(),
                        tenant_id: invoice.tenant_id.toString()
                    }
                });

                // Record payment transaction
                await fastify.db.pool.query(`
                    INSERT INTO payment_transactions (tenant_id, invoice_id, stripe_payment_intent_id, amount_cents, currency, status, processed_at)
                    VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
                `, [
                    invoice.tenant_id,
                    invoiceId,
                    paymentIntent.id,
                    paymentIntent.amount,
                    paymentIntent.currency.toUpperCase(),
                    paymentIntent.status
                ]);

                // Update invoice status if payment succeeded
                if (paymentIntent.status === 'succeeded') {
                    await fastify.db.pool.query(`
                        UPDATE invoices 
                        SET status = 'paid', amount_paid_cents = $1, paid_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                        WHERE id = $2
                    `, [paymentIntent.amount, invoiceId]);
                }

                return {
                    payment_intent: paymentIntent,
                    invoice_updated: paymentIntent.status === 'succeeded'
                };

            } catch (error) {
                fastify.log.error('Failed to process payment:', error);
                throw error;
            }
        }
    });

    // Enhanced Billing endpoints
    fastify.get('/billing/usage', {
        preHandler: [fastify.authenticate],
        schema: {
            description: 'Get usage statistics and billing information',
            tags: ['Billing'],
            security: [{ apiKey: [] }],
            querystring: {
                type: 'object',
                properties: {
                    month: { type: 'number', minimum: 1, maximum: 12 },
                    year: { type: 'number', minimum: 2020 }
                }
            }
        }
    }, async (request, reply) => {
        const tenantId = request.user.tenant_id;
        const month = request.query.month || new Date().getMonth() + 1;
        const year = request.query.year || new Date().getFullYear();

        try {
            const bill = await fastify.monetization.calculateBill(tenantId, month, year);
            return bill;
        } catch (error) {
            reply.code(500).send({
                error: 'Internal Server Error',
                message: 'Failed to get usage statistics'
            });
        }
    });

    fastify.get('/billing/plans', {
        schema: {
            description: 'Get available subscription plans',
            tags: ['Billing']
        }
    }, async (request, reply) => {
        try {
            const result = await fastify.db.pool.query(`
                SELECT id, name, display_name, description, price_cents, billing_interval, 
                       requests_included, rate_limit_per_minute, features, overage_price_cents
                FROM subscription_plans 
                WHERE is_active = true 
                ORDER BY price_cents
            `);

            return { plans: result.rows };
        } catch (error) {
            reply.code(500).send({
                error: 'Internal Server Error',
                message: 'Failed to get subscription plans'
            });
        }
    });

    // Subscription Management
    fastify.post('/billing/subscription', {
        preHandler: [fastify.authenticate],
        schema: {
            description: 'Create or update subscription',
            tags: ['Billing'],
            security: [{ apiKey: [] }],
            body: {
                type: 'object',
                required: ['plan_id'],
                properties: {
                    plan_id: { type: 'number' },
                    payment_method_id: { type: 'string' },
                    trial_days: { type: 'number', minimum: 0, maximum: 30 }
                }
            }
        }
    }, async (request, reply) => {
        const tenantId = request.user.tenant_id;
        const { plan_id, payment_method_id, trial_days = 0 } = request.body;

        try {
            const subscription = await fastify.monetization.createSubscription(
                tenantId, 
                plan_id, 
                payment_method_id, 
                trial_days
            );
            return subscription;
        } catch (error) {
            reply.code(400).send({
                error: 'Bad Request',
                message: error.message
            });
        }
    });

    // Customer Management
    fastify.post('/billing/customer', {
        preHandler: [fastify.authenticate],
        schema: {
            description: 'Create or update customer billing profile',
            tags: ['Billing'],
            security: [{ apiKey: [] }],
            body: {
                type: 'object',
                required: ['email', 'name'],
                properties: {
                    email: { type: 'string', format: 'email' },
                    name: { type: 'string' },
                    company_name: { type: 'string' },
                    billing_address: { type: 'object' }
                }
            }
        }
    }, async (request, reply) => {
        const tenantId = request.user.tenant_id;
        const { email, name, company_name, billing_address } = request.body;

        try {
            const customer = await fastify.monetization.createStripeCustomer(
                tenantId, 
                email, 
                company_name || name,
                { company_name, billing_address: JSON.stringify(billing_address) }
            );
            return { customer_id: customer.id };
        } catch (error) {
            reply.code(400).send({
                error: 'Bad Request',
                message: error.message
            });
        }
    });

    // Invoice Management
    fastify.get('/billing/invoices', {
        preHandler: [fastify.authenticate],
        schema: {
            description: 'Get invoices for tenant',
            tags: ['Billing'],
            security: [{ apiKey: [] }],
            querystring: {
                type: 'object',
                properties: {
                    limit: { type: 'number', minimum: 1, maximum: 100, default: 20 },
                    offset: { type: 'number', minimum: 0, default: 0 },
                    status: { type: 'string', enum: ['draft', 'open', 'paid', 'void', 'uncollectible'] }
                }
            }
        }
    }, async (request, reply) => {
        const tenantId = request.user.tenant_id;
        const { limit = 20, offset = 0, status } = request.query;

        try {
            let query = `
                SELECT i.*, 
                       json_agg(
                           json_build_object(
                               'description', ili.description,
                               'quantity', ili.quantity,
                               'unit_price_cents', ili.unit_price_cents,
                               'total_cents', ili.total_cents,
                               'item_type', ili.item_type
                           )
                       ) as line_items
                FROM invoices i
                LEFT JOIN invoice_line_items ili ON i.id = ili.invoice_id
                WHERE i.tenant_id = $1
            `;
            
            const params = [tenantId];
            
            if (status) {
                query += ` AND i.status = $${params.length + 1}`;
                params.push(status);
            }
            
            query += ` GROUP BY i.id ORDER BY i.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
            params.push(limit, offset);

            const result = await fastify.db.pool.query(query, params);
            return { invoices: result.rows };
        } catch (error) {
            reply.code(500).send({
                error: 'Internal Server Error',
                message: 'Failed to get invoices'
            });
        }
    });

    fastify.post('/billing/invoices/:id/pay', {
        preHandler: [fastify.authenticate],
        schema: {
            description: 'Process payment for invoice',
            tags: ['Billing'],
            security: [{ apiKey: [] }],
            params: {
                type: 'object',
                properties: {
                    id: { type: 'number' }
                }
            },
            body: {
                type: 'object',
                required: ['payment_method_id'],
                properties: {
                    payment_method_id: { type: 'string' }
                }
            }
        }
    }, async (request, reply) => {
        const invoiceId = request.params.id;
        const { payment_method_id } = request.body;

        try {
            const result = await fastify.monetization.processPayment(invoiceId, payment_method_id);
            return result;
        } catch (error) {
            reply.code(400).send({
                error: 'Payment Failed',
                message: error.message
            });
        }
    });

    // Webhook endpoint for Stripe events
    fastify.post('/billing/webhook', {
        schema: {
            description: 'Handle Stripe webhook events',
            tags: ['Billing'],
            body: { type: 'object' }
        }
    }, async (request, reply) => {
        const sig = request.headers['stripe-signature'];
        const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

        try {
            const event = stripe.webhooks.constructEvent(request.body, sig, endpointSecret);

            // Log the event
            await fastify.db.pool.query(`
                INSERT INTO billing_events (tenant_id, event_type, object_type, object_id, stripe_event_id, event_data)
                VALUES ($1, $2, $3, $4, $5, $6)
            `, [
                0, // Will be updated based on event data
                event.type,
                event.data.object.object,
                0, // Will be updated based on event data
                event.id,
                JSON.stringify(event.data)
            ]);

            // Handle specific events
            switch (event.type) {
                case 'invoice.payment_succeeded':
                    await this.handleInvoicePaymentSucceeded(event.data.object);
                    break;
                case 'invoice.payment_failed':
                    await this.handleInvoicePaymentFailed(event.data.object);
                    break;
                case 'subscription.updated':
                    await this.handleSubscriptionUpdated(event.data.object);
                    break;
                case 'subscription.deleted':
                    await this.handleSubscriptionDeleted(event.data.object);
                    break;
                default:
                    fastify.log.info(`Unhandled event type: ${event.type}`);
            }

            reply.send({ received: true });
        } catch (error) {
            fastify.log.error('Webhook error:', error);
            reply.code(400).send({ error: 'Webhook error' });
        }
    });

    // Webhook event handlers
    fastify.decorate('handleInvoicePaymentSucceeded', async (invoice) => {
        try {
            // Update invoice status in database
            await fastify.db.pool.query(`
                UPDATE invoices 
                SET status = 'paid', amount_paid_cents = $1, paid_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                WHERE stripe_invoice_id = $2
            `, [invoice.amount_paid, invoice.id]);

            fastify.log.info(`Invoice payment succeeded: ${invoice.id}`);
        } catch (error) {
            fastify.log.error('Failed to handle invoice payment succeeded:', error);
        }
    });

    fastify.decorate('handleInvoicePaymentFailed', async (invoice) => {
        try {
            // Update invoice status and trigger notifications
            await fastify.db.pool.query(`
                UPDATE invoices 
                SET status = 'uncollectible', updated_at = CURRENT_TIMESTAMP
                WHERE stripe_invoice_id = $1
            `, [invoice.id]);

            // Get tenant info for notification
            const tenantResult = await fastify.db.pool.query(`
                SELECT t.id, t.name FROM tenants t
                JOIN customer_billing_profiles cbp ON t.id = cbp.tenant_id
                WHERE cbp.stripe_customer_id = $1
            `, [invoice.customer]);

            if (tenantResult.rows.length > 0) {
                const tenant = tenantResult.rows[0];
                await fastify.webhooks.trigger(tenant.id, 'payment_failed', {
                    invoice_id: invoice.id,
                    amount: invoice.amount_due,
                    attempt_count: invoice.attempt_count
                });
            }

            fastify.log.warn(`Invoice payment failed: ${invoice.id}`);
        } catch (error) {
            fastify.log.error('Failed to handle invoice payment failed:', error);
        }
    });

    fastify.decorate('handleSubscriptionUpdated', async (subscription) => {
        try {
            // Update subscription in database
            await fastify.db.pool.query(`
                UPDATE subscriptions 
                SET status = $1, current_period_start = $2, current_period_end = $3, 
                    cancel_at_period_end = $4, updated_at = CURRENT_TIMESTAMP
                WHERE stripe_subscription_id = $5
            `, [
                subscription.status,
                new Date(subscription.current_period_start * 1000),
                new Date(subscription.current_period_end * 1000),
                subscription.cancel_at_period_end,
                subscription.id
            ]);

            fastify.log.info(`Subscription updated: ${subscription.id}`);
        } catch (error) {
            fastify.log.error('Failed to handle subscription updated:', error);
        }
    });

    fastify.decorate('handleSubscriptionDeleted', async (subscription) => {
        try {
            // Update subscription status
            await fastify.db.pool.query(`
                UPDATE subscriptions 
                SET status = 'canceled', canceled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                WHERE stripe_subscription_id = $1
            `, [subscription.id]);

            // Get tenant info for notification
            const tenantResult = await fastify.db.pool.query(`
                SELECT t.id, t.name FROM tenants t
                JOIN subscriptions s ON t.id = s.tenant_id
                WHERE s.stripe_subscription_id = $1
            `, [subscription.id]);

            if (tenantResult.rows.length > 0) {
                const tenant = tenantResult.rows[0];
                await fastify.webhooks.trigger(tenant.id, 'subscription_canceled', {
                    subscription_id: subscription.id,
                    canceled_at: new Date()
                });
            }

            fastify.log.info(`Subscription canceled: ${subscription.id}`);
        } catch (error) {
            fastify.log.error('Failed to handle subscription deleted:', error);
        }
    });

    // Hook into request logging to track usage with enhanced metrics
    fastify.addHook('onResponse', async (request, reply) => {
        if (request.apiKey && reply.statusCode < 500) {
            // Only count successful requests for billing
            await fastify.monetization.trackUsage(
                request.apiKey.id,
                request.user.tenant_id,
                request.url
            );
        }
    });

    fastify.log.info('Enhanced monetization plugin with Stripe integration registered successfully');
}

module.exports = fp(monetizationPlugin);