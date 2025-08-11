import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import APIKeys from '../APIKeys'
import { apiKeyService } from '../../../services/apiKeyService'

// Mock the API service with all required methods
vi.mock('../../../services/apiKeyService', () => ({
  apiKeyService: {
    getAPIKeys: vi.fn(),
    getAPIKey: vi.fn(),
    createAPIKey: vi.fn(),
    updateAPIKey: vi.fn(),
    deleteAPIKey: vi.fn(),
    revokeAPIKey: vi.fn(),
    getAPIKeyUsage: vi.fn(),
    bulkDeleteAPIKeys: vi.fn(),
    bulkRevokeAPIKeys: vi.fn(),
  },
}))

// Mock Material-UI components
vi.mock('@mui/material', () => ({
  Box: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  Typography: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  Button: ({ children, onClick, startIcon, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {startIcon && <span>{startIcon}</span>}
      {children}
    </button>
  ),
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  Alert: ({ children, severity, ...props }: any) => (
    <div data-severity={severity} {...props}>{children}</div>
  ),
  TextField: ({ placeholder, value, onChange, InputProps, ...props }: any) => (
    <input 
      placeholder={placeholder} 
      value={value} 
      onChange={onChange} 
      {...props} 
    />
  ),
  FormControl: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  InputLabel: ({ children, ...props }: any) => <label {...props}>{children}</label>,
  Select: ({ children, value, onChange, ...props }: any) => (
    <select value={value} onChange={onChange} {...props}>{children}</select>
  ),
  MenuItem: ({ children, value, ...props }: any) => (
    <option value={value} {...props}>{children}</option>
  ),
  Chip: ({ label, color, variant, ...props }: any) => (
    <span data-color={color} data-variant={variant} {...props}>{label}</span>
  ),
  InputAdornment: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  Menu: ({ children, open, anchorEl, ...props }: any) => 
    open ? <div {...props}>{children}</div> : null,
  ListItemText: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  Checkbox: ({ checked, onChange, indeterminate, ...props }: any) => (
    <input 
      type="checkbox" 
      checked={checked} 
      onChange={onChange} 
      {...props} 
    />
  ),
  FormControlLabel: ({ control, label, ...props }: any) => (
    <label {...props}>
      {control}
      {label}
    </label>
  ),
}))

vi.mock('@mui/icons-material', () => ({
  Add: () => <span>Add</span>,
  Search: () => <span>Search</span>,
  FilterList: () => <span>Filter</span>,
  MoreVert: () => <span>More</span>,
}))

const mockApiKeys = [
  {
    id: 1,
    name: 'Production API Key',
    key_hash: 'sk_prod_abcd1234efgh5678',
    permissions: ['read:analytics', 'write:keys'],
    rate_limit: 10000,
    ip_whitelist: [],
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    last_used_at: '2024-01-15T10:30:00Z',
    usage_stats: {
      total_requests: 15420,
      requests_today: 1250,
      last_24h_requests: 2100,
    },
  },
  {
    id: 2,
    name: 'Development API Key',
    key_hash: 'sk_dev_ijkl9012mnop3456',
    permissions: ['read:analytics'],
    rate_limit: 1000,
    ip_whitelist: ['192.168.1.1', '10.0.0.1'],
    is_active: true,
    created_at: '2024-01-02T00:00:00Z',
    last_used_at: '2024-01-14T15:45:00Z',
    usage_stats: {
      total_requests: 3250,
      requests_today: 125,
      last_24h_requests: 180,
    },
  },
  {
    id: 3,
    name: 'Inactive Test Key',
    key_hash: 'sk_test_qrst7890uvwx1234',
    permissions: ['read:analytics'],
    rate_limit: 500,
    ip_whitelist: [],
    is_active: false,
    created_at: '2024-01-03T00:00:00Z',
    usage_stats: {
      total_requests: 50,
      requests_today: 0,
      last_24h_requests: 0,
    },
  },
]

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

describe('API Key Management Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiKeyService.getAPIKeys).mockResolvedValue(mockApiKeys)
  })

  it('displays all API keys with correct information', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Production API Key')).toBeInTheDocument()
      expect(screen.getByText('Development API Key')).toBeInTheDocument()
      expect(screen.getByText('Inactive Test Key')).toBeInTheDocument()
    })
  })

  it('shows search and filtering functionality', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Search functionality
      const searchInput = screen.getByPlaceholderText('Search API keys...')
      expect(searchInput).toBeInTheDocument()
      
      // Filter functionality
      const statusFilter = screen.getByDisplayValue('all')
      expect(statusFilter).toBeInTheDocument()
      
      // Results counter
      expect(screen.getByText('3 results')).toBeInTheDocument()
    })
  })

  it('handles search filtering correctly', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const searchInput = screen.getByPlaceholderText('Search API keys...')
      fireEvent.change(searchInput, { target: { value: 'Production' } })
      
      // Should show filtered results
      expect(screen.getByText('1 results')).toBeInTheDocument()
    })
  })

  it('handles status filtering correctly', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const statusFilter = screen.getByDisplayValue('all')
      fireEvent.change(statusFilter, { target: { value: 'active' } })
      
      // Should show only active keys
      expect(screen.getByText('2 results')).toBeInTheDocument()
    })
  })

  it('supports bulk operations', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Select multiple keys
      const checkboxes = screen.getAllByRole('checkbox')
      fireEvent.click(checkboxes[1]) // Select first key
      fireEvent.click(checkboxes[2]) // Select second key
      
      // Should show bulk actions
      expect(screen.getByText(/Bulk Actions \(2\)/)).toBeInTheDocument()
    })
  })

  it('handles API key deletion with confirmation', async () => {
    vi.mocked(apiKeyService.deleteAPIKey).mockResolvedValue()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const deleteButtons = screen.getAllByText('Delete')
      fireEvent.click(deleteButtons[0])
    })
    
    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to delete this API key?')
    await waitFor(() => {
      expect(apiKeyService.deleteAPIKey).toHaveBeenCalledWith(1)
    })
    
    confirmSpy.mockRestore()
  })

  it('handles API key revocation with confirmation', async () => {
    vi.mocked(apiKeyService.revokeAPIKey).mockResolvedValue()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const revokeButtons = screen.getAllByText('Revoke')
      fireEvent.click(revokeButtons[0])
    })
    
    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to revoke this API key?')
    await waitFor(() => {
      expect(apiKeyService.revokeAPIKey).toHaveBeenCalledWith(1)
    })
    
    confirmSpy.mockRestore()
  })

  it('displays usage analytics for API keys', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Should show usage statistics
      expect(screen.getByText('15,420 total')).toBeInTheDocument()
      expect(screen.getByText('1250 today')).toBeInTheDocument()
      expect(screen.getByText('3,250 total')).toBeInTheDocument()
      expect(screen.getByText('125 today')).toBeInTheDocument()
    })
  })

  it('shows performance indicators', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Should show 24h request counts
      expect(screen.getByText('2100 req/24h')).toBeInTheDocument()
      expect(screen.getByText('180 req/24h')).toBeInTheDocument()
    })
  })

  it('displays rate limit usage bars', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Should show usage percentages
      expect(screen.getByText('13%')).toBeInTheDocument() // 1250/10000 = 12.5%
      expect(screen.getByText('13%')).toBeInTheDocument() // 125/1000 = 12.5%
    })
  })

  it('handles error states gracefully', async () => {
    vi.mocked(apiKeyService.getAPIKeys).mockRejectedValue(new Error('API Error'))
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Failed to load API keys. Please try again.')).toBeInTheDocument()
    })
  })

  it('supports create API key workflow', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    const createButton = screen.getByText('Create API Key')
    fireEvent.click(createButton)
    
    // Should open create dialog
    expect(screen.getByText('Create New API Key')).toBeInTheDocument()
  })

  it('supports edit API key workflow', async () => {
    vi.mocked(apiKeyService.getAPIKey).mockResolvedValue(mockApiKeys[0])
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const editButtons = screen.getAllByText('Edit')
      fireEvent.click(editButtons[0])
    })
    
    // Should open edit dialog
    expect(screen.getByText('Edit API Key')).toBeInTheDocument()
  })

  it('supports view usage analytics workflow', async () => {
    vi.mocked(apiKeyService.getAPIKey).mockResolvedValue(mockApiKeys[0])
    vi.mocked(apiKeyService.getAPIKeyUsage).mockResolvedValue({
      summary: { total_requests: 15420, successful_requests: 14890 },
      timeline: [],
      top_endpoints: [],
      error_breakdown: [],
    })
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const analyticsButtons = screen.getAllByText('Analytics')
      fireEvent.click(analyticsButtons[0])
    })
    
    // Should open usage dialog
    expect(screen.getByText('Usage Analytics')).toBeInTheDocument()
  })
})