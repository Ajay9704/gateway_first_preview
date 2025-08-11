import { Environment, EnvironmentAnalytics } from '../types/environment';

// Mock environment service
export const environmentService = {
  async getEnvironments(): Promise<{ environments: Environment[] }> {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    return {
      environments: [
        {
          id: 1,
          name: 'Development',
          slug: 'development',
          description: 'Development environment for testing',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: 2,
          name: 'Staging',
          slug: 'staging',
          description: 'Staging environment for pre-production testing',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: 3,
          name: 'Production',
          slug: 'production',
          description: 'Production environment',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]
    };
  },

  async getEnvironmentAnalytics(
    environmentId: number, 
    params: { start_date: string; end_date: string }
  ): Promise<{ analytics: EnvironmentAnalytics[] }> {
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Generate mock analytics data
    const analytics: EnvironmentAnalytics[] = Array.from({ length: 24 }, (_, i) => ({
      date: new Date(Date.now() - (23 - i) * 60 * 60 * 1000).toISOString().split('T')[0],
      hour: i,
      total_requests: Math.floor(Math.random() * 1000) + 100,
      successful_requests: Math.floor(Math.random() * 900) + 90,
      failed_requests: Math.floor(Math.random() * 100) + 10,
      avg_response_time: (Math.random() * 200 + 50).toFixed(2),
      total_data_transferred: Math.floor(Math.random() * 1000000) + 100000,
      unique_api_keys: Math.floor(Math.random() * 20) + 5,
    }));

    return { analytics };
  },
};