import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import Analytics from '../Analytics'
import { analyticsService } from '../../../services/analyticsService'
import { websocketService } from '../../../services/websocketService'

// Mock the services
vi.mock('../../../services/analyticsService')
vi.mock('../../../services/websocketService')

// Mock the chart components to avoid canvas issues in tests
vi.mock('../components/RealTimeMetricsChart', () => ({
  default: ({ title }: { title: string }) => <div data-testid="realtime-chart">{title}</div>
}))

vi.mock('../components/ResponseTimeChart', () => ({
  default: ({ loading }: { loading: boolean }) => (
    <div data-testid="response-time-chart">
      {loading ? 'Loading...' : 'Response Time Chart'}
    </div>
  )
}))

vi.mock('../components/MetricsChart', () => ({
  default: ({ loading }: { loading: boolean }) => (
    <div data-testid="metrics-chart">
      {loading ? 'Loading...' : 'Metrics Chart'}
    </div>
  )
}))

vi.mock('../components/TopEndpointsChart', () => ({
  default: ({ loading }: { loading: boolean }) => (
    <div data-testid="endpoints-chart">
      {loading ? 'Loading...' : 'Top Endpoints Chart'}
    </div>
  )
}))

vi.mock('../components/ErrorAnalysis', () => ({
  default: ({ loading }: { loading: boolean }) => (
    <div data-testid="error-analysis">
      {loading ? 'Loading...' : 'Error Analysis'}
    </div>
  )
}))

vi.mock('../components/TenantAnalytics', () => ({
  default: ({ period }: { period: string }) => (
    <div data-testid="tenant-analytics">Tenant Analytics - {period}</div>
  )
}))

vi.mock('../components/DateRangeSelector', () => ({
  default: ({ onApply }: { onApply: () => void }) => (
    <div data-testid="date-range-selector">
      <button onClick={onApply}>Apply</button>
    </div>
  )
}))

vi.mock('../components/ReportExporter', () => ({
  default: () => <div data-testid="report-exporter">Report Exporter</div>
}))

const mockAnalyticsService = analyticsService as any
const mockWebsocketService = websocketService as any

const mockDashboardMetrics = {
  total_requests: 1000,
  total_errors: 50,
  avg_response_time: 250,
  active_api_keys: 10,
  requests_per_second: 5.5,
  error_rate: 5.0,
  uptime: 99.9,
  top_endpoints: [],
  recent_activity: []
}

const mockMetricsData = [
  {
    timestamp: '2024-01-01T10:00:00Z',
    requests: 100,
    errors: 5,
    response_time: 200
  },
  {
    timestamp: '2024-01-01T11:00:00Z',
    requests: 120,
    errors: 3,
    response_time: 180
  }
]

const mockTopEndpoints = [
  { endpoint: '/api/users', requests: 500, avg_response_time: 150 },
  { endpoint: '/api/orders', requests: 300, avg_response_time: 200 }
]

const mockErrorAnalysis = {
  total_errors: 50,
  errors: [
    { status_code: 404, message: 'Not Found', count: 30 },
    { status_code: 500, message: 'Internal Server Error', count: 20 }
  ]
}

const renderWithQueryClient = (component: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      {component}
    </QueryClientProvider>
  )
}

describe('Analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    mockAnalyticsService.getDashboardMetrics = vi.fn().mockResolvedValue(mockDashboardMetrics)
    mockAnalyticsService.getMetrics = vi.fn().mockResolvedValue(mockMetricsData)
    mockAnalyticsService.getResponseTimeMetrics = vi.fn().mockResolvedValue([])
    mockAnalyticsService.getTopEndpoints = vi.fn().mockResolvedValue(mockTopEndpoints)
    mockAnalyticsService.getErrorAnalysis = vi.fn().mockResolvedValue(mockErrorAnalysis)
    
    mockWebsocketService.connect = vi.fn().mockResolvedValue(undefined)
    mockWebsocketService.subscribe = vi.fn().mockReturnValue(() => {})
    mockWebsocketService.disconnect = vi.fn()
  })

  it('renders analytics dashboard with all tabs', async () => {
    renderWithQueryClient(<Analytics />)

    expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument()
    expect(screen.getByText('Overview')).toBeInTheDocument()
    expect(screen.getByText('Response Times')).toBeInTheDocument()
    expect(screen.getByText('Tenant Analytics')).toBeInTheDocument()
    expect(screen.getByText('Reports & Export')).toBeInTheDocument()
  })

  it('initializes WebSocket connection on mount', async () => {
    renderWithQueryClient(<Analytics />)

    expect(mockWebsocketService.connect).toHaveBeenCalled()
    expect(mockWebsocketService.subscribe).toHaveBeenCalledWith(
      'connection_status',
      expect.any(Function)
    )
  })

  it('displays real-time connection status', async () => {
    mockWebsocketService.subscribe = vi.fn().mockImplementation((event, callback) => {
      if (event === 'connection_status') {
        callback({ connected: true })
      }
      return () => {}
    })

    renderWithQueryClient(<Analytics />)

    await waitFor(() => {
      expect(screen.getByText('Real-time updates active')).toBeInTheDocument()
    })
  })

  it('switches between tabs correctly', async () => {
    renderWithQueryClient(<Analytics />)

    // Initially on Overview tab
    expect(screen.getByTestId('realtime-chart')).toBeInTheDocument()

    // Switch to Response Times tab
    fireEvent.click(screen.getByText('Response Times'))
    await waitFor(() => {
      expect(screen.getByTestId('response-time-chart')).toBeInTheDocument()
    })

    // Switch to Tenant Analytics tab
    fireEvent.click(screen.getByText('Tenant Analytics'))
    await waitFor(() => {
      expect(screen.getByTestId('tenant-analytics')).toBeInTheDocument()
    })

    // Switch to Reports tab
    fireEvent.click(screen.getByText('Reports & Export'))
    await waitFor(() => {
      expect(screen.getByTestId('date-range-selector')).toBeInTheDocument()
      expect(screen.getByTestId('report-exporter')).toBeInTheDocument()
    })
  })

  it('loads dashboard metrics on mount', async () => {
    renderWithQueryClient(<Analytics />)

    await waitFor(() => {
      expect(mockAnalyticsService.getDashboardMetrics).toHaveBeenCalledWith('last7days')
    })
  })

  it('loads metrics data for charts', async () => {
    renderWithQueryClient(<Analytics />)

    await waitFor(() => {
      expect(mockAnalyticsService.getMetrics).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        'hour'
      )
    })
  })

  it('loads top endpoints data', async () => {
    renderWithQueryClient(<Analytics />)

    await waitFor(() => {
      expect(mockAnalyticsService.getTopEndpoints).toHaveBeenCalledWith('last7days', 10)
    })
  })

  it('loads error analysis data', async () => {
    renderWithQueryClient(<Analytics />)

    await waitFor(() => {
      expect(mockAnalyticsService.getErrorAnalysis).toHaveBeenCalledWith('last7days')
    })
  })

  it('handles date range changes', async () => {
    renderWithQueryClient(<Analytics />)

    // Switch to Reports tab
    fireEvent.click(screen.getByText('Reports & Export'))

    await waitFor(() => {
      const applyButton = screen.getByText('Apply')
      fireEvent.click(applyButton)
    })

    // Should refetch metrics when date range is applied
    await waitFor(() => {
      expect(mockAnalyticsService.getMetrics).toHaveBeenCalled()
    })
  })

  it('displays error message when dashboard data fails to load', async () => {
    mockAnalyticsService.getDashboardMetrics = vi.fn().mockRejectedValue(new Error('API Error'))

    renderWithQueryClient(<Analytics />)

    await waitFor(() => {
      expect(screen.getByText('Failed to load analytics data. Please try again.')).toBeInTheDocument()
    })
  })

  it('cleans up WebSocket connection on unmount', () => {
    const { unmount } = renderWithQueryClient(<Analytics />)

    unmount()

    expect(mockWebsocketService.disconnect).toHaveBeenCalled()
  })

  it('refetches data at regular intervals', async () => {
    vi.useFakeTimers()
    
    renderWithQueryClient(<Analytics />)

    // Fast-forward 60 seconds
    vi.advanceTimersByTime(60000)

    await waitFor(() => {
      expect(mockAnalyticsService.getDashboardMetrics).toHaveBeenCalledTimes(2)
    })

    vi.useRealTimers()
  })
})