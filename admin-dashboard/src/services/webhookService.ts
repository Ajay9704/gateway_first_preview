import { api } from './api';

export interface Webhook {
  id: number;
  url: string;
  events: string[];
  is_active: boolean;
  timeout: number;
  description: string;
  failure_count: number;
  last_failure_at: string | null;
  disabled_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface WebhookAnalytics {
  id: number;
  url: string;
  events: string[];
  total_deliveries: number;
  successful_deliveries: number;
  failed_deliveries: number;
  avg_response_time: number;
  last_delivery_at: string | null;
  success_rate: number;
}

export interface WebhookDelivery {
  id: number;
  event: string;
  status: 'success' | 'failed' | 'retry';
  attempt: number;
  status_code: number | null;
  response_time: number | null;
  error_message: string | null;
  created_at: string;
}

export interface CreateWebhookRequest {
  url: string;
  events: string[];
  secret?: string;
  timeout?: number;
  description?: string;
}

export interface UpdateWebhookRequest {
  url?: string;
  events?: string[];
  timeout?: number;
  description?: string;
  is_active?: boolean;
}

export interface TestWebhookRequest {
  custom_payload?: any;
}

export interface TestWebhookResponse {
  success: boolean;
  status?: number;
  response_time?: number;
  error?: string;
  status_code?: number;
  message: string;
}

export interface GetWebhooksParams {
  include_analytics?: boolean;
  time_range?: '1h' | '24h' | '7d' | '30d' | '90d';
}

export interface GetDeliveriesParams {
  limit?: number;
  offset?: number;
  status?: 'success' | 'failed' | 'retry';
}

export interface GetAnalyticsParams {
  time_range?: '1h' | '24h' | '7d' | '30d' | '90d';
}

class WebhookService {
  async getWebhooks(params: GetWebhooksParams = {}) {
    const response = await api.get('/webhooks', { params });
    return response.data;
  }

  async getWebhook(id: number, params: GetWebhooksParams = {}) {
    const response = await api.get(`/webhooks/${id}`, { params });
    return response.data;
  }

  async createWebhook(data: CreateWebhookRequest) {
    const response = await api.post('/webhooks', data);
    return response.data;
  }

  async updateWebhook(id: number, data: UpdateWebhookRequest) {
    const response = await api.put(`/webhooks/${id}`, data);
    return response.data;
  }

  async deleteWebhook(id: number) {
    const response = await api.delete(`/webhooks/${id}`);
    return response.data;
  }

  async testWebhook(id: number, customPayload?: any): Promise<TestWebhookResponse> {
    const response = await api.post(`/webhooks/${id}/test`, {
      custom_payload: customPayload
    });
    return response.data;
  }

  async getWebhookDeliveries(id: number, params: GetDeliveriesParams = {}) {
    const response = await api.get(`/webhooks/${id}/deliveries`, { params });
    return response.data;
  }

  async getWebhookAnalytics(id: number, params: GetAnalyticsParams = {}) {
    const response = await api.get(`/webhooks/${id}/analytics`, { params });
    return response.data;
  }

  // Available webhook events
  getAvailableEvents() {
    return [
      'rate_limit_exceeded',
      'auth_failure', 
      'new_user_registered',
      'api_key_created',
      'api_key_revoked',
      'service_error',
      'policy_violation',
      'quota_exceeded',
      'tenant_created',
      'billing_event',
      'security_alert'
    ];
  }

  // Event descriptions for UI
  getEventDescriptions() {
    return {
      'rate_limit_exceeded': 'Triggered when API rate limits are exceeded',
      'auth_failure': 'Triggered when authentication fails',
      'new_user_registered': 'Triggered when a new user registers',
      'api_key_created': 'Triggered when a new API key is created',
      'api_key_revoked': 'Triggered when an API key is revoked',
      'service_error': 'Triggered when service errors occur',
      'policy_violation': 'Triggered when policy violations are detected',
      'quota_exceeded': 'Triggered when usage quotas are exceeded',
      'tenant_created': 'Triggered when a new tenant is created',
      'billing_event': 'Triggered for billing-related events',
      'security_alert': 'Triggered for security-related alerts'
    };
  }

  // Format webhook URL for display
  formatWebhookUrl(url: string, maxLength: number = 50) {
    if (url.length <= maxLength) return url;
    return url.substring(0, maxLength - 3) + '...';
  }

  // Get webhook status color
  getWebhookStatusColor(webhook: Webhook) {
    if (!webhook.is_active) return 'default';
    if (webhook.failure_count > 5) return 'error';
    if (webhook.failure_count > 0) return 'warning';
    return 'success';
  }

  // Get webhook status text
  getWebhookStatusText(webhook: Webhook) {
    if (!webhook.is_active) return 'Disabled';
    if (webhook.failure_count > 5) return 'Failing';
    if (webhook.failure_count > 0) return 'Issues';
    return 'Active';
  }

  // Format success rate
  formatSuccessRate(rate: number | undefined) {
    if (rate === undefined || isNaN(rate)) return 'N/A';
    return `${rate.toFixed(1)}%`;
  }

  // Format response time
  formatResponseTime(time: number | undefined) {
    if (time === undefined || isNaN(time)) return 'N/A';
    if (time < 1000) return `${Math.round(time)}ms`;
    return `${(time / 1000).toFixed(1)}s`;
  }

  // Format delivery count
  formatDeliveryCount(count: number | undefined) {
    if (count === undefined || isNaN(count)) return '0';
    if (count < 1000) return count.toString();
    if (count < 1000000) return `${(count / 1000).toFixed(1)}K`;
    return `${(count / 1000000).toFixed(1)}M`;
  }

  // Validate webhook URL
  validateWebhookUrl(url: string): { valid: boolean; error?: string } {
    try {
      const parsedUrl = new URL(url);
      
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return { valid: false, error: 'URL must use HTTP or HTTPS protocol' };
      }
      
      if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
        return { valid: false, error: 'Localhost URLs are not allowed' };
      }
      
      return { valid: true };
    } catch (error) {
      return { valid: false, error: 'Invalid URL format' };
    }
  }

  // Generate sample payload for testing
  generateSamplePayload(event: string) {
    const basePayload = {
      id: 'test-' + Date.now(),
      event,
      timestamp: new Date().toISOString(),
      tenant_id: 1,
      test: true
    };

    const eventPayloads: Record<string, any> = {
      'rate_limit_exceeded': {
        ...basePayload,
        data: {
          api_key_id: 123,
          limit: 1000,
          current_usage: 1001,
          window: '1h'
        }
      },
      'auth_failure': {
        ...basePayload,
        data: {
          ip_address: '192.168.1.1',
          user_agent: 'Test User Agent',
          reason: 'Invalid API key'
        }
      },
      'api_key_created': {
        ...basePayload,
        data: {
          api_key_id: 456,
          name: 'Test API Key',
          permissions: ['read', 'write']
        }
      },
      'service_error': {
        ...basePayload,
        data: {
          error_code: 'INTERNAL_ERROR',
          message: 'Database connection failed',
          endpoint: '/api/v1/users'
        }
      }
    };

    return eventPayloads[event] || {
      ...basePayload,
      data: {
        message: `Sample data for ${event} event`
      }
    };
  }
}

export const webhookService = new WebhookService();