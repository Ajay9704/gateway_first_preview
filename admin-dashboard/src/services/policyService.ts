import { api } from './api';

export interface Policy {
  id: string;
  name: string;
  description: string;
  version: string;
  status: 'active' | 'inactive' | 'draft';
  createdAt: string;
  executionCount: number;
  errorCount: number;
  avgExecutionTime: number;
  config: {
    priority: number;
    timeout: number;
    critical: boolean;
    hooks: string[];
  };
  code: string;
}

export interface PolicyVersion {
  version: string;
  code: string;
  config: any;
  createdAt: string;
  createdBy: string;
  deployedAt?: string;
  status: 'active' | 'inactive' | 'archived';
  changeLog?: string;
  size: number;
  executionStats?: {
    totalExecutions: number;
    errorCount: number;
    avgExecutionTime: number;
  };
}

export interface TestResult {
  success: boolean;
  executionTime: number;
  result?: any;
  error?: string;
  logs: Array<{
    level: 'info' | 'warn' | 'error';
    message: string;
    timestamp: string;
  }>;
  response?: {
    status: number;
    headers: Record<string, string>;
    body: any;
  };
}

export interface CreatePolicyRequest {
  name: string;
  description: string;
  code: string;
  config: {
    priority: number;
    timeout: number;
    critical: boolean;
    hooks: string[];
  };
}

export interface TestPolicyRequest {
  request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  };
  context: {
    timestamp: number;
    requestId: string;
    ip: string;
  };
}

class PolicyService {
  async listPolicies(): Promise<Policy[]> {
    const response = await api.get('/admin/policies');
    return response.data;
  }

  async getPolicy(policyId: string): Promise<Policy> {
    const response = await api.get(`/admin/policies/${policyId}`);
    return response.data;
  }

  async createPolicy(policy: CreatePolicyRequest): Promise<Policy> {
    const response = await api.post('/admin/policies', policy);
    return response.data;
  }

  async updatePolicy(policyId: string, policy: Partial<CreatePolicyRequest>): Promise<Policy> {
    const response = await api.put(`/admin/policies/${policyId}`, policy);
    return response.data;
  }

  async deletePolicy(policyId: string): Promise<void> {
    await api.delete(`/admin/policies/${policyId}`);
  }

  async updatePolicyStatus(policyId: string, status: 'active' | 'inactive'): Promise<void> {
    await api.patch(`/admin/policies/${policyId}/status`, { status });
  }

  async testPolicy(policyId: string, testRequest: TestPolicyRequest): Promise<TestResult> {
    const response = await api.post(`/admin/policies/${policyId}/test`, testRequest);
    return response.data;
  }

  async validatePolicyCode(code: string): Promise<{
    valid: boolean;
    errors: Array<{
      line: number;
      column: number;
      message: string;
      severity: 'error' | 'warning';
    }>;
  }> {
    const response = await api.post('/admin/policies/validate', { code });
    return response.data;
  }

  async getPolicyVersions(policyId: string): Promise<PolicyVersion[]> {
    const response = await api.get(`/admin/policies/${policyId}/versions`);
    return response.data;
  }

  async restorePolicyVersion(policyId: string, version: string): Promise<Policy> {
    const response = await api.post(`/admin/policies/${policyId}/versions/${version}/restore`);
    return response.data;
  }

  async deletePolicyVersion(policyId: string, version: string): Promise<void> {
    await api.delete(`/admin/policies/${policyId}/versions/${version}`);
  }

  async deployPolicy(policyId: string, environment: string): Promise<{
    success: boolean;
    deploymentId: string;
    message: string;
  }> {
    const response = await api.post(`/admin/policies/${policyId}/deploy`, { environment });
    return response.data;
  }

  async getPolicyDeployments(policyId: string): Promise<Array<{
    id: string;
    environment: string;
    version: string;
    status: 'pending' | 'deployed' | 'failed' | 'rolled_back';
    deployedAt: string;
    deployedBy: string;
    message?: string;
  }>> {
    const response = await api.get(`/admin/policies/${policyId}/deployments`);
    return response.data;
  }

  async rollbackPolicyDeployment(policyId: string, deploymentId: string): Promise<void> {
    await api.post(`/admin/policies/${policyId}/deployments/${deploymentId}/rollback`);
  }

  async getPolicyExecutionStats(policyId: string, timeRange: string = '24h'): Promise<{
    totalExecutions: number;
    successfulExecutions: number;
    errorExecutions: number;
    avgExecutionTime: number;
    executionTrend: Array<{
      timestamp: string;
      executions: number;
      errors: number;
      avgTime: number;
    }>;
  }> {
    const response = await api.get(`/admin/policies/${policyId}/stats`, {
      params: { timeRange }
    });
    return response.data;
  }

  async exportPolicy(policyId: string): Promise<Blob> {
    const response = await api.get(`/admin/policies/${policyId}/export`, {
      responseType: 'blob'
    });
    return response.data;
  }

  async importPolicy(policyData: FormData): Promise<Policy> {
    const response = await api.post('/admin/policies/import', policyData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  }

  async installMarketplacePolicy(marketplacePolicyId: string, installData: {
    name: string;
    description: string;
    code: string;
    config: any;
  }): Promise<Policy> {
    const response = await api.post('/admin/policies/marketplace/install', {
      marketplacePolicyId,
      ...installData
    });
    return response.data;
  }

  async searchMarketplacePolicies(query: string, category?: string): Promise<Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    tags: string[];
    rating: number;
    downloads: number;
    version: string;
    author: {
      name: string;
      verified: boolean;
    };
  }>> {
    const response = await api.get('/admin/policies/marketplace/search', {
      params: { query, category }
    });
    return response.data;
  }

  async getPolicyLogs(policyId: string, options: {
    startTime?: string;
    endTime?: string;
    level?: 'info' | 'warn' | 'error';
    limit?: number;
  } = {}): Promise<Array<{
    timestamp: string;
    level: 'info' | 'warn' | 'error';
    message: string;
    requestId?: string;
    executionTime?: number;
    error?: string;
  }>> {
    const response = await api.get(`/admin/policies/${policyId}/logs`, {
      params: options
    });
    return response.data;
  }

  async createPolicyFromTemplate(templateId: string, customization: {
    name: string;
    description: string;
    config?: any;
  }): Promise<Policy> {
    const response = await api.post('/admin/policies/templates/create', {
      templateId,
      ...customization
    });
    return response.data;
  }

  async getPolicyTemplates(): Promise<Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    code: string;
    config: any;
    tags: string[];
  }>> {
    const response = await api.get('/admin/policies/templates');
    return response.data;
  }

  async duplicatePolicy(policyId: string, newName: string): Promise<Policy> {
    const response = await api.post(`/admin/policies/${policyId}/duplicate`, {
      name: newName
    });
    return response.data;
  }

  async getPolicyDependencies(policyId: string): Promise<{
    dependencies: Array<{
      policyId: string;
      name: string;
      type: 'required' | 'optional';
      reason: string;
    }>;
    dependents: Array<{
      policyId: string;
      name: string;
      type: 'hard' | 'soft';
      reason: string;
    }>;
  }> {
    const response = await api.get(`/admin/policies/${policyId}/dependencies`);
    return response.data;
  }

  async bulkUpdatePolicies(policyIds: string[], updates: {
    status?: 'active' | 'inactive';
    config?: Partial<Policy['config']>;
  }): Promise<{
    updated: string[];
    failed: Array<{
      policyId: string;
      error: string;
    }>;
  }> {
    const response = await api.patch('/admin/policies/bulk', {
      policyIds,
      updates
    });
    return response.data;
  }

  async getPolicyPerformanceMetrics(policyId: string, timeRange: string = '24h'): Promise<{
    avgExecutionTime: number;
    p95ExecutionTime: number;
    p99ExecutionTime: number;
    memoryUsage: number;
    cpuUsage: number;
    errorRate: number;
    throughput: number;
    timeline: Array<{
      timestamp: string;
      avgTime: number;
      errorRate: number;
      throughput: number;
    }>;
  }> {
    const response = await api.get(`/admin/policies/${policyId}/performance`, {
      params: { timeRange }
    });
    return response.data;
  }
}

export const policyService = new PolicyService();