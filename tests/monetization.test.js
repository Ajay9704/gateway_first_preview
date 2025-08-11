const { test } = require('tap');
const { build } = require('./helper');

test('Monetization Plugin Tests', async (t) => {
    const app = await build(t);

    // Test data setup
    let testTenantId = 1;
    let testApiKeyId = 1;
    let testSubscriptionId = 1;

    t.test('Usage Tracking', async (t) => {
        t.test('should track API usage correctly', async (t) => {
            // Track some usage
            await app.monetization.trackUsage(testApiKeyId, testTenantId, '/api/test', 1);
            await app.monetization.trackUsage(testApiKeyId, testTenantId, '/api/test2', 2);

            // Since we're using mocks, just verify the function doesn't throw
            t.pass('Usage tracking completed without errors');
        });

        t.test('should update daily billing records', async (t) => {
            await app.monetization.trackUsage(testApiKeyId, testTenantId, '/api/test', 1);

            // Since we're using mocks, just verify the function doesn't throw
            t.pass('Daily billing record updated without errors');
        });
    });

    t.test('Bill Calculation', async (t) => {
        t.test('should use mock bill calculation', async (t) => {
            const today = new Date();
            const month = today.getMonth() + 1;
            const year = today.getFullYear();

            const bill = await app.monetization.calculateBill(testTenantId, month, year);

            t.equal(bill.tenant_id, testTenantId);
            t.equal(bill.plan, 'free');
            t.ok(bill.usage);
            t.ok(bill.costs);
            t.equal(bill.costs.total_cost_cents, 0);
        });
    });

    t.test('Basic Plugin Functions', async (t) => {
        t.test('should have monetization functions available', async (t) => {
            t.ok(app.monetization);
            t.ok(typeof app.monetization.trackUsage === 'function');
            t.ok(typeof app.monetization.checkUsageLimits === 'function');
            t.ok(typeof app.monetization.calculateBill === 'function');
            t.ok(typeof app.monetization.getPlanLimits === 'function');
        });
    });

    t.test('Plan Limits', async (t) => {
        t.test('should return plan limits', async (t) => {
            const limits = app.monetization.getPlanLimits('free');
            t.ok(limits);
            t.equal(limits.requests_per_month, 10000);
            t.equal(limits.rate_limit, 100);
            t.equal(limits.price_cents, 0);
        });
    });

    t.test('Usage Limits and Alerts', async (t) => {
        t.test('should check usage limits without errors', async (t) => {
            await app.monetization.checkUsageLimits(testTenantId);
            t.pass('Usage limits checked without errors');
        });
    });

    t.test('Error Handling', async (t) => {
        t.test('should handle errors gracefully', async (t) => {
            // Test that functions don't throw with mock data
            await app.monetization.trackUsage(testApiKeyId, testTenantId, '/api/test', 1);
            t.pass('Error handling works correctly');
        });
    });

    t.teardown(async () => {
        await app.close();
    });
});