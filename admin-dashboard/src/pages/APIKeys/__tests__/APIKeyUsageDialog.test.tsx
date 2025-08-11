import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import APIKeyUsageDialog from '../components/APIKeyUsageDialog'
import { apiKeyService } from '../../../services/apiKeyService'

// Mock Chart.js
vi.mock('react-chartjs-2', () => ({
  Line: ({ data, options }: any) => (
    <div data-testid="usage-chart">
      <div>Chart Data: {JSON.stringify(data.labels)}</div>
      <div>Datasets: {data.datasets.length}</div>
    </div>
  ),
}))

// Mock the API service
vi.mock('../../../services/apiKeyService', () => ({
  apiKeyService: {
    getAPIKey: vi.fn(),
    getAPIKeyUsage: vi.fn(),
  },
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}

const mockApiKey = {
  id: 1,
  name: 'Test API Key',
  key_hash: 'abcd1234efgh5678',
  permissions: ['read:analytics'],
  rate_limit: 1000,
  ip_whitelist: [],
  is_active: true,
  created_at: '2024-01-01T00:00:00Z',
}

const mockUsageData = {
  summary: {
    total_requests: 15420,
    successful_requests: 14890,
    failed_requests: 530,
    avg_response_time: 245,
    peak_requests_per_hour: 1250,
    data_transferred: '2.4 GB',
  },
  timeline: [
    { date: 'Jan 01', requests: 2100, errors: 45, avg_response_time: 180 },
    { date: 'Jan 02', requests: 2300, errors: 52, avg_response_time: 195 },
    { date: 'Jan 03', requests: 1950, errors: 38, avg_response_time: 210 },
  ],
  top_endpoints: [
    { endpoint: '/api/v1/users', requests: 5420, avg_response_time: 180 },
    { endpoint: '/api/v1/orders', requests: 3210, avg_response_time: 320 },
  ],
  error_breakdown: [
    { status: 400, count: 245, percentage: 46.2 },
    { status: 401, count: 156, percentage: 29.4 },
  ],
}

const defaultProps = {
  open: true,
  keyId: 1,
  onClose: vi.fn(),
}

describe('APIKeyUsageDialog Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiKeyService.getAPIKey).mockResolvedValue(mockApiKey)
    vi.mocked(apiKeyService.getAPIKeyUsage).mockResolvedValue(mockUsageData)
  })

  it('renders usage dialog when open', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Usage Analytics')).toBeInTheDocument()
    })
  })

  it('does not render when closed', () => {
    const closedProps = { ...defaultProps, open: false }
    render(<APIKeyUsageDialog {...closedProps} />, { wrapper: createWrapper() })
    
    expect(screen.queryByText('Usage Analytics')).not.toBeInTheDocument()
  })

  it('shows loading state while fetching data', () => {
    // Mock delayed responses
    vi.mocked(apiKeyService.getAPIKey).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    )
    
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('displays API key information in header', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Test API Key • abcd1234...')).toBeInTheDocument()
    })
  })

  it('displays summary metrics cards', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('15,420')).toBeInTheDocument() // Total requests
      expect(screen.getByText('Total Requests')).toBeInTheDocument()
      
      expect(screen.getByText('96.6%')).toBeInTheDocument() // Success rate
      expect(screen.getByText('Success Rate')).toBeInTheDocument()
      
      expect(screen.getByText('245ms')).toBeInTheDocument() // Avg response time
      expect(screen.getByText('Avg Response Time')).toBeInTheDocument()
      
      expect(screen.getByText('1,250')).toBeInTheDocument() // Peak requests
      expect(screen.getByText('Peak Requests/Hour')).toBeInTheDocument()
    })
  })

  it('renders usage timeline chart', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Usage Timeline')).toBeInTheDocument()
      expect(screen.getByTestId('usage-chart')).toBeInTheDocument()
    })
  })

  it('displays top endpoints list', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Top Endpoints')).toBeInTheDocument()
      expect(screen.getByText('/api/v1/users')).toBeInTheDocument()
      expect(screen.getByText('/api/v1/orders')).toBeInTheDocument()
      expect(screen.getByText('5,420 requests')).toBeInTheDocument()
      expect(screen.getByText('180ms avg')).toBeInTheDocument()
    })
  })

  it('displays error breakdown', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Error Breakdown')).toBeInTheDocument()
      expect(screen.getByText('HTTP 400')).toBeInTheDocument()
      expect(screen.getByText('HTTP 401')).toBeInTheDocument()
      expect(screen.getByText('245')).toBeInTheDocument() // Error count
      expect(screen.getByText('46.2%')).toBeInTheDocument() // Error percentage
    })
  })

  it('handles period selection change', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByLabelText('Period')).toBeInTheDocument()
    })
    
    const periodSelect = screen.getByLabelText('Period')
    fireEvent.mouseDown(periodSelect)
    
    await waitFor(() => {
      expect(screen.getByText('Last 30 days')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('Last 30 days'))
    
    await waitFor(() => {
      expect(apiKeyService.getAPIKeyUsage).toHaveBeenCalledWith(1, '30d')
    })
  })

  it('calls onClose when Close button is clicked', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Close')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('Close'))
    
    expect(defaultProps.onClose).toHaveBeenCalled()
  })

  it('calculates success rate correctly', async () => {
    const customUsageData = {
      ...mockUsageData,
      summary: {
        ...mockUsageData.summary,
        total_requests: 1000,
        successful_requests: 850,
      },
    }
    
    vi.mocked(apiKeyService.getAPIKeyUsage).mockResolvedValue(customUsageData)
    
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('85.0%')).toBeInTheDocument() // 850/1000 = 85%
    })
  })

  it('handles different period options', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const periodSelect = screen.getByLabelText('Period')
      fireEvent.mouseDown(periodSelect)
    })
    
    await waitFor(() => {
      expect(screen.getByText('Last 24 hours')).toBeInTheDocument()
      expect(screen.getByText('Last 7 days')).toBeInTheDocument()
      expect(screen.getByText('Last 30 days')).toBeInTheDocument()
      expect(screen.getByText('Last 90 days')).toBeInTheDocument()
    })
  })

  it('displays formatted numbers correctly', async () => {
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Check that large numbers are formatted with commas
      expect(screen.getByText('15,420')).toBeInTheDocument()
      expect(screen.getByText('1,250')).toBeInTheDocument()
      expect(screen.getByText('5,420 requests')).toBeInTheDocument()
    })
  })

  it('handles empty or missing data gracefully', async () => {
    const emptyUsageData = {
      summary: {
        total_requests: 0,
        successful_requests: 0,
        failed_requests: 0,
        avg_response_time: 0,
        peak_requests_per_hour: 0,
        data_transferred: '0 B',
      },
      timeline: [],
      top_endpoints: [],
      error_breakdown: [],
    }
    
    vi.mocked(apiKeyService.getAPIKeyUsage).mockResolvedValue(emptyUsageData)
    
    render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('0')).toBeInTheDocument() // Total requests
      expect(screen.getByText('0ms')).toBeInTheDocument() // Avg response time
    })
  })

  it('refetches data when keyId changes', async () => {
    const { rerender } = render(<APIKeyUsageDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(apiKeyService.getAPIKey).toHaveBeenCalledWith(1)
      expect(apiKeyService.getAPIKeyUsage).toHaveBeenCalledWith(1, '7d')
    })
    
    // Change keyId
    rerender(<APIKeyUsageDialog {...defaultProps} keyId={2} />)
    
    await waitFor(() => {
      expect(apiKeyService.getAPIKey).toHaveBeenCalledWith(2)
      expect(apiKeyService.getAPIKeyUsage).toHaveBeenCalledWith(2, '7d')
    })
  })

  it('does not fetch data when dialog is closed', () => {
    const closedProps = { ...defaultProps, open: false }
    render(<APIKeyUsageDialog {...closedProps} />, { wrapper: createWrapper() })
    
    expect(apiKeyService.getAPIKey).not.toHaveBeenCalled()
    expect(apiKeyService.getAPIKeyUsage).not.toHaveBeenCalled()
  })
})