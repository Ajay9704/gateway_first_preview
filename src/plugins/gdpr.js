const fp = require('fastify-plugin');
const fs = require('fs').promises;
const path = require('path');

async function gdprPlugin(fastify, options) {
  
  // GDPR compliance utilities
  fastify.decorate('gdpr', {
    
    // Export user data (Right to Data Portability - Article 20)
    async exportUserData(userId, requestedBy) {
      try {
        // Log the data export request
        await fastify.auditLog.logDataAccess({
          user_id: requestedBy,
          accessed_user_id: userId,
          data_type: 'full_export',
          access_type: 'export',
          details: { export_type: 'gdpr_request' },
          ip_address: null,
          tenant_id: null
        });

        const userData = {};

        // Export user profile data
        const userProfile = await fastify.db.query(`
          SELECT id, email, name, tenant_id, roles, permissions, 
                 created_at, updated_at, last_login_at, email_verified
          FROM users WHERE id = $1
        `, [userId]);

        if (userProfile.rows.length === 0) {
          throw new Error('User not found');
        }

        userData.profile = userProfile.rows[0];

        // Export API keys
        const apiKeys = await fastify.db.query(`
          SELECT id, name, permissions, rate_limit, ip_whitelist, 
                 is_active, expires_at, last_used_at, created_at
          FROM api_keys WHERE user_id = $1
        `, [userId]);
        userData.api_keys = apiKeys.rows;

        // Export authentication logs
        const authLogs = await fastify.db.query(`
          SELECT auth_method, success, failure_reason, ip_address, 
                 user_agent, created_at
          FROM authentication_logs WHERE user_id = $1
          ORDER BY created_at DESC LIMIT 1000
        `, [userId]);
        userData.authentication_logs = authLogs.rows;

        // Export request logs (last 30 days)
        const requestLogs = await fastify.db.query(`
          SELECT method, endpoint, status_code, response_time, 
                 ip_address, user_agent, timestamp
          FROM request_logs 
          WHERE api_key_id IN (SELECT id FROM api_keys WHERE user_id = $1)
            AND timestamp >= NOW() - INTERVAL '30 days'
          ORDER BY timestamp DESC LIMIT 10000
        `, [userId]);
        userData.request_logs = requestLogs.rows;

        // Export billing data
        const billingData = await fastify.db.query(`
          SELECT period_start, period_end, total_requests, 
                 billable_requests, overage_requests, cost_cents, created_at
          FROM usage_billing 
          WHERE tenant_id = (SELECT tenant_id FROM users WHERE id = $1)
          ORDER BY period_start DESC LIMIT 100
        `, [userId]);
        userData.billing_data = billingData.rows;

        // Export webhook configurations
        const webhooks = await fastify.db.query(`
          SELECT url, events, is_active, created_at
          FROM webhooks 
          WHERE tenant_id = (SELECT tenant_id FROM users WHERE id = $1)
        `, [userId]);
        userData.webhooks = webhooks.rows;

        // Export data access logs
        const dataAccessLogs = await fastify.db.query(`
          SELECT data_type, access_type, details, ip_address, created_at
          FROM data_access_logs WHERE accessed_user_id = $1
          ORDER BY created_at DESC LIMIT 1000
        `, [userId]);
        userData.data_access_logs = dataAccessLogs.rows;

        // Add export metadata
        userData.export_metadata = {
          export_date: new Date().toISOString(),
          exported_by: requestedBy,
          user_id: userId,
          export_type: 'gdpr_full_export',
          data_retention_policy: 'Data is retained according to our privacy policy',
          contact_info: 'privacy@company.com'
        };

        return userData;

      } catch (error) {
        fastify.log.error('Failed to export user data:', error);
        throw error;
      }
    },

    // Delete user data (Right to Erasure - Article 17)
    async deleteUserData(userId, requestedBy, options = {}) {
      try {
        const { 
          anonymize = true, 
          deleteApiKeys = true, 
          deleteLogs = false,
          retainBilling = true 
        } = options;

        // Log the data deletion request
        await fastify.auditLog.logDataAccess({
          user_id: requestedBy,
          accessed_user_id: userId,
          data_type: 'full_deletion',
          access_type: 'delete',
          details: { 
            deletion_type: 'gdpr_request',
            options: options
          },
          ip_address: null,
          tenant_id: null
        });

        const deletionResults = {
          user_profile: false,
          api_keys: false,
          authentication_logs: false,
          request_logs: false,
          webhooks: false,
          data_access_logs: false
        };

        // Start transaction
        await fastify.db.query('BEGIN');

        try {
          // Get user info before deletion
          const userInfo = await fastify.db.query(`
            SELECT email, name, tenant_id FROM users WHERE id = $1
          `, [userId]);

          if (userInfo.rows.length === 0) {
            throw new Error('User not found');
          }

          const user = userInfo.rows[0];

          // Delete or anonymize API keys
          if (deleteApiKeys) {
            await fastify.db.query(`
              DELETE FROM api_keys WHERE user_id = $1
            `, [userId]);
            deletionResults.api_keys = true;
          } else if (anonymize) {
            await fastify.db.query(`
              UPDATE api_keys SET 
                name = 'Anonymized Key',
                user_id = NULL
              WHERE user_id = $1
            `, [userId]);
            deletionResults.api_keys = 'anonymized';
          }

          // Delete authentication logs (if requested)
          if (deleteLogs) {
            await fastify.db.query(`
              DELETE FROM authentication_logs WHERE user_id = $1
            `, [userId]);
            deletionResults.authentication_logs = true;
          } else if (anonymize) {
            await fastify.db.query(`
              UPDATE authentication_logs SET 
                user_id = NULL,
                email = 'anonymized@example.com'
              WHERE user_id = $1
            `, [userId]);
            deletionResults.authentication_logs = 'anonymized';
          }

          // Anonymize request logs
          if (anonymize) {
            await fastify.db.query(`
              UPDATE request_logs SET 
                ip_address = '0.0.0.0',
                user_agent = 'Anonymized'
              WHERE api_key_id IN (SELECT id FROM api_keys WHERE user_id = $1)
            `, [userId]);
            deletionResults.request_logs = 'anonymized';
          }

          // Delete webhooks
          await fastify.db.query(`
            DELETE FROM webhooks WHERE tenant_id = $1
          `, [user.tenant_id]);
          deletionResults.webhooks = true;

          // Delete data access logs
          await fastify.db.query(`
            DELETE FROM data_access_logs WHERE accessed_user_id = $1
          `, [userId]);
          deletionResults.data_access_logs = true;

          // Delete or anonymize user profile
          if (anonymize) {
            await fastify.db.query(`
              UPDATE users SET 
                email = $1,
                name = 'Anonymized User',
                password_hash = NULL,
                verification_token = NULL,
                roles = '[]',
                permissions = '[]'
              WHERE id = $2
            `, [`anonymized_${userId}@example.com`, userId]);
            deletionResults.user_profile = 'anonymized';
          } else {
            await fastify.db.query(`
              DELETE FROM users WHERE id = $1
            `, [userId]);
            deletionResults.user_profile = true;
          }

          // Commit transaction
          await fastify.db.query('COMMIT');

          // Log successful deletion
          await fastify.auditLog.logAdminAction({
            user_id: requestedBy,
            action_type: 'gdpr_data_deletion',
            resource_type: 'user',
            resource_id: userId,
            details: {
              deletion_results: deletionResults,
              original_email: user.email,
              options: options
            },
            ip_address: null,
            user_agent: null,
            tenant_id: user.tenant_id
          });

          return {
            success: true,
            user_id: userId,
            deletion_results: deletionResults,
            deletion_date: new Date().toISOString()
          };

        } catch (error) {
          // Rollback transaction
          await fastify.db.query('ROLLBACK');
          throw error;
        }

      } catch (error) {
        fastify.log.error('Failed to delete user data:', error);
        throw error;
      }
    },

    // Get data processing activities (Article 30 - Records of Processing)
    async getProcessingActivities() {
      return {
        activities: [
          {
            name: 'API Gateway User Management',
            purpose: 'Managing user accounts and authentication for API access',
            legal_basis: 'Contract performance',
            data_categories: ['Identity data', 'Contact data', 'Authentication data'],
            data_subjects: ['API users', 'Developers', 'Administrators'],
            recipients: ['Internal staff', 'Cloud service providers'],
            retention_period: '2 years after account closure',
            security_measures: ['Encryption at rest', 'Access controls', 'Audit logging']
          },
          {
            name: 'API Usage Analytics',
            purpose: 'Monitoring API usage and performance for service improvement',
            legal_basis: 'Legitimate interest',
            data_categories: ['Usage data', 'Technical data', 'Log data'],
            data_subjects: ['API users'],
            recipients: ['Internal staff', 'Analytics providers'],
            retention_period: '1 year',
            security_measures: ['Pseudonymization', 'Access controls', 'Regular deletion']
          },
          {
            name: 'Billing and Payments',
            purpose: 'Processing payments and managing subscriptions',
            legal_basis: 'Contract performance',
            data_categories: ['Financial data', 'Usage data', 'Contact data'],
            data_subjects: ['Paying customers'],
            recipients: ['Payment processors', 'Accounting staff'],
            retention_period: '7 years (legal requirement)',
            security_measures: ['PCI DSS compliance', 'Encryption', 'Access controls']
          },
          {
            name: 'Security Monitoring',
            purpose: 'Detecting and preventing security threats',
            legal_basis: 'Legitimate interest',
            data_categories: ['Log data', 'IP addresses', 'Usage patterns'],
            data_subjects: ['All users'],
            recipients: ['Security team', 'Security service providers'],
            retention_period: '6 months',
            security_measures: ['Encryption', 'Access controls', 'Automated deletion']
          }
        ],
        last_updated: new Date().toISOString(),
        data_controller: {
          name: 'API Gateway Company',
          contact: 'privacy@company.com',
          dpo_contact: 'dpo@company.com'
        }
      };
    },

    // Generate privacy policy compliance report
    async generateComplianceReport() {
      try {
        const report = {
          report_date: new Date().toISOString(),
          data_subjects_count: 0,
          data_exports_last_30_days: 0,
          data_deletions_last_30_days: 0,
          security_events_last_30_days: 0,
          retention_compliance: {},
          consent_status: {}
        };

        // Count data subjects
        const subjectsCount = await fastify.db.query(`
          SELECT COUNT(*) as count FROM users WHERE created_at >= NOW() - INTERVAL '1 year'
        `);
        report.data_subjects_count = parseInt(subjectsCount.rows[0].count);

        // Count data exports in last 30 days
        const exportsCount = await fastify.db.query(`
          SELECT COUNT(*) as count FROM data_access_logs 
          WHERE access_type = 'export' AND created_at >= NOW() - INTERVAL '30 days'
        `);
        report.data_exports_last_30_days = parseInt(exportsCount.rows[0].count);

        // Count data deletions in last 30 days
        const deletionsCount = await fastify.db.query(`
          SELECT COUNT(*) as count FROM audit_logs 
          WHERE action_type = 'gdpr_data_deletion' AND created_at >= NOW() - INTERVAL '30 days'
        `);
        report.data_deletions_last_30_days = parseInt(deletionsCount.rows[0].count);

        // Count security events in last 30 days
        const securityCount = await fastify.db.query(`
          SELECT COUNT(*) as count FROM security_events 
          WHERE created_at >= NOW() - INTERVAL '30 days'
        `);
        report.security_events_last_30_days = parseInt(securityCount.rows[0].count);

        // Check retention compliance
        const oldLogs = await fastify.db.query(`
          SELECT COUNT(*) as count FROM request_logs 
          WHERE timestamp < NOW() - INTERVAL '1 year'
        `);
        report.retention_compliance.old_logs_count = parseInt(oldLogs.rows[0].count);

        const oldAuthLogs = await fastify.db.query(`
          SELECT COUNT(*) as count FROM authentication_logs 
          WHERE created_at < NOW() - INTERVAL '2 years'
        `);
        report.retention_compliance.old_auth_logs_count = parseInt(oldAuthLogs.rows[0].count);

        return report;

      } catch (error) {
        fastify.log.error('Failed to generate compliance report:', error);
        throw error;
      }
    },

    // Clean up old data according to retention policies
    async cleanupOldData() {
      try {
        const cleanupResults = {
          request_logs_deleted: 0,
          auth_logs_deleted: 0,
          security_events_deleted: 0,
          cleanup_date: new Date().toISOString()
        };

        // Delete request logs older than 1 year
        const requestLogsResult = await fastify.db.query(`
          DELETE FROM request_logs WHERE timestamp < NOW() - INTERVAL '1 year'
        `);
        cleanupResults.request_logs_deleted = requestLogsResult.rowCount;

        // Delete authentication logs older than 2 years
        const authLogsResult = await fastify.db.query(`
          DELETE FROM authentication_logs WHERE created_at < NOW() - INTERVAL '2 years'
        `);
        cleanupResults.auth_logs_deleted = authLogsResult.rowCount;

        // Delete security events older than 6 months
        const securityEventsResult = await fastify.db.query(`
          DELETE FROM security_events WHERE created_at < NOW() - INTERVAL '6 months'
        `);
        cleanupResults.security_events_deleted = securityEventsResult.rowCount;

        // Log cleanup activity
        await fastify.auditLog.logAdminAction({
          user_id: null,
          action_type: 'data_retention_cleanup',
          resource_type: 'system',
          resource_id: null,
          details: cleanupResults,
          ip_address: null,
          user_agent: 'system',
          tenant_id: null
        });

        return cleanupResults;

      } catch (error) {
        fastify.log.error('Failed to cleanup old data:', error);
        throw error;
      }
    }
  });

  fastify.log.info('GDPR plugin registered successfully');
}

module.exports = fp(gdprPlugin);