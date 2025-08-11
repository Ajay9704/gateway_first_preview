import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import TenantAnalytics from '../components/TenantAnalytics'
import { analyticsService } from '../../../services/analyticsService'
import { tenantService } from '../../../services/tenantService'

vi.mock('../../../services/analyticsService')
vi.mock('../../../services/tenantService')

const mockAnalyticsService = analyticsService as any
const mockTenantService = tenantService as any

const mockTenants = [
  { id: '1', name: 'Tenant A', slug: 'tenant-a' },
  { id: '2', name: 'Tenant B', slug: 'tenant-b' }
]

const mockTenantMetrics = {
  tenant_id: '1',
  tenant_name: 'Tenant A',
  total_requests: 5000,
  total_errors: 50,
  avg_response_time: 200,
  unique_api_keys: 5,
  bandwidth_used: 1024000,
  error_rate: 1.0,
  top_endpoints: [
    { endpoint: '/api/users', requests: 2000, avg_response_time: 150 },
    { endpoint: '/api/orders', requests: 1500, avg_response_time: 200 }
  ]
}

const mockAllTenantsMetrics = [
  {
    tenant_id: '1',
    tenant_name: 'Tenant A',
    total_requests: 5000,
    total_errors: 50,
    avg_response_time: 200,
    unique_api_keys: 5,
    bandwidth_used: 1024000,
    error_rate: 1.0,
    top_endpoints: []
  },
  {
    tenant_id: '2',
    tenant_name: 'Tenant B',
    total_requests: 3000,
    total_errors: 150,
    avg_response_time: 300,
    unique_api_keys: 3,
    bandwidth_used: 512000,
    error_rate: 5.0,
    top_endpoints: []
  }
]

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

describe('TenantAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    mockTenantService.getTenants = vi.fn().mockResolvedValue(mockTenants)
    mockAnalyticsService.getTenantMetrics = vi.fn().mockResolvedValue(mockTenantMetrics)
    mockAnalyticsService.getAllTenantsMetrics = vi.fn().mockResolvedValue(mockAllTenantsMetrics)
  })

  it('renders all tenants overview by default', async () => {
    renderWithQueryClient(
      <TenantAnalytics period="24h" />
    )

    expect(screen.getByText('All Tenants Overview')).toBeInTheDocument()
    
    await waitFor(() => {
      expect(screen.getByText('Tenant Comparison')).toBeInTheDocument()
    })
  })

  it('loads and displays all tenants metrics', async () => {
    renderWithQueryClient(
      <TenantAnalytics period="24h" />
    )

    await waitFor(() => {
      expect(mockAnalyticsService.getAllTenantsMetrics).toHaveBeenCalledWith('24h')
      expect(screen.getByText('Tenant A')).toBeInTheDocument()
      expect(screen.getByText('Tenant B')).toBeInTheDocument()
      expect(screen.getByText('5,000')).toBeInTheDocument() // Tenant A requests
      expect(screen.getByText('3,000')).toBeInTheDocument() // Tenant B requests
    })
  })

  it('displays error rates with appropriate colors', async () => {
    renderWithQueryClient(
      <TenantAnalytics period="24h" />
    )

    await waitFor(() => {
      const errorRateChips = screen.getAllByText(/\d+\.\d+%/)
      expect(errorRateChips).toHaveLength(2)
      
      // Check that error rates are displayed
      expect(screen.getByText('1.00%')).toBeInTheDocument()
      expect(screen.getByText('5.00%')).toBeInTheDocument()
    })
  })

  it('formats bandwidth usage correctly', async () => {
    renderWithQueryClient(
      <TenantAnalytics period="24h" />
    )

    await waitFor(() => {
      expect(screen.getByText('1 MB')).toBeInTheDocument() // 1024000 bytes
      expect(screen.getByText('500 KB')).toBeInTheDocument() // 512000 bytes
    })
  })

  it('allows tenant selection from dropdown', async () => {
    const onTenantChange = vi.fn()
    
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        onTenantChange={onTenantChange}
      />
    )

    await waitFor(() => {
      expect(mockTenantService.getTenants).toHaveBeenCalled()
    })

    const selectButton = screen.getByLabelText('Select Tenant')
    fireEvent.mouseDown(selectButton)

    await waitFor(() => {
      const tenantOption = screen.getByText('Tenant A')
      fireEvent.click(tenantOption)
    })

    expect(onTenantChange).toHaveBeenCalledWith('1')
  })

  it('displays detailed view for selected tenant', async () => {
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        selectedTenant="1"
      />
    )

    await waitFor(() => {
      expect(mockAnalyticsService.getTenantMetrics).toHaveBeenCalledWith('24h', '1')
      expect(screen.getByText('Tenant Analytics: Tenant A')).toBeInTheDocument()
    })
  })

  it('shows tenant-specific metrics in detailed view', async () => {
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        selectedTenant="1"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('5,000')).toBeInTheDocument() // Total requests
      expect(screen.getByText('50')).toBeInTheDocument() // Total errors
      expect(screen.getByText('200ms')).toBeInTheDocument() // Avg response time
      expect(screen.getByText('5')).toBeInTheDocument() // Active API keys
    })
  })

  it('displays top endpoints for selected tenant', async () => {
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        selectedTenant="1"
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Top Endpoints')).toBeInTheDocument()
      expect(screen.getByText('/api/users')).toBeInTheDocument()
      expect(screen.getByText('/api/orders')).toBeInTheDocument()
      expect(screen.getByText('2,000')).toBeInTheDocument() // /api/users requests
      expect(screen.getByText('1,500')).toBeInTheDocument() // /api/orders requests
    })
  })

  it('calculates percentage of total requests correctly', async () => {
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        selectedTenant="1"
      />
    )

    await waitFor(() => {
      // /api/users: 2000/5000 = 40%
      expect(screen.getByText('40.0%')).toBeInTheDocument()
      // /api/orders: 1500/5000 = 30%
      expect(screen.getByText('30.0%')).toBeInTheDocument()
    })
  })

  it('allows switching between overview and detailed view modes', async () => {
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        selectedTenant="1"
      />
    )

    await waitFor(() => {
      const viewSelect = screen.getByLabelText('View')
      fireEvent.mouseDown(viewSelect)
      
      const detailedOption = screen.getByText('Detailed')
      fireEvent.click(detailedOption)
    })

    // Should still show the same content since it's already in detailed view
    expect(screen.getByText('Tenant Analytics: Tenant A')).toBeInTheDocument()
  })

  it('handles tenant row clicks in overview mode', async () => {
    const onTenantChange = vi.fn()
    
    renderWithQueryClient(
      <TenantAnalytics 
        period="24h" 
        onTenantChange={onTenantChange}
      />
    )

    await waitFor(() => {
      const tenantRow = screen.getByText('Tenant A').closest('tr')
      if (tenantRow) {
        fireEvent.click(tenantRow)
      }
    })

    expect(onTenantChange).toHaveBeenCalledWith('1')
  })

  it('shows loading state while fetching data', () => {
    mockAnalyticsService.getAllTenantsMetrics = vi.fn().mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 1000))
    )

    renderWithQueryClient(
      <TenantAnalytics period="24h" />
    )

    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('updates data when period changes', async () => {
    const { rerender } = renderWithQueryClient(
      <TenantAnalytics period="24h" />
    )

    await waitFor(() => {
      expect(mockAnalyticsService.getAllTenantsMetrics).toHaveBeenCalledWith('24h')
    })

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <TenantAnalytics period="7d" />
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(mockAnalyticsService.getAllTenantsMetrics).toHaveBeenCalledWith('7d')
    })
  })
})