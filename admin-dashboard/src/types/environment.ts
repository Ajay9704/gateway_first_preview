export interface Environment {
  id: number;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EnvironmentAnalytics {
  date: string;
  hour: number;
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  avg_response_time: string;
  total_data_transferred: number;
  unique_api_keys: number;
}