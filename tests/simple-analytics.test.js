const { test } = require('tap');

test('Simple Analytics Test', async (t) => {
  t.ok(true, 'This test should pass');
  
  // Test that we can require the analytics plugin
  const analyticsPlugin = require('../src/plugins/analytics');
  t.ok(analyticsPlugin, 'Analytics plugin should be loadable');
  
  // Test that we can require the alerting plugin
  const alertingPlugin = require('../src/plugins/alerting');
  t.ok(alertingPlugin, 'Alerting plugin should be loadable');
});