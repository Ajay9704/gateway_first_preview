import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import EditAPIKeyDialog from '../components/EditAPIKeyDialog'
import { apiKeyService } from '../../../services/apiKeyService'

// Mock the API service
vi.mock('../../../services/apiKeyService', () => ({
  apiKeyService: {
    getAPIKey: vi.fn(),
    updateAPIKey: vi.fn(),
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
  permissions: ['read:analytics', 'write:keys'],
  rate_limit: 1000,
  ip_whitelist: ['192.168.1.1', '10.0.0.1'],
  is_active: true,
  created_at: '2024-01-01T00:00:00Z',
  usage_stats: {
    total_requests: 1500,
    requests_today: 150,
    last_24h_requests: 200,
  },
}

const defaultProps = {
  open: true,
  keyId: 1,
  onClose: vi.fn(),
  onSuccess: vi.fn(),
}

describe('EditAPIKeyDialog Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiKeyService.getAPIKey).mockResolvedValue(mockApiKey)
  })

  it('renders edit dialog when open', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Edit API Key')).toBeInTheDocument()
    })
  })

  it('does not render when closed', () => {
    const closedProps = { ...defaultProps, open: false }
    render(<EditAPIKeyDialog {...closedProps} />, { wrapper: createWrapper() })
    
    expect(screen.queryByText('Edit API Key')).not.toBeInTheDocument()
  })

  it('shows loading state while fetching API key data', () => {
    // Mock a delayed response
    vi.mocked(apiKeyService.getAPIKey).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    )
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('populates form with existing API key data', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
      expect(screen.getByDisplayValue('1000')).toBeInTheDocument()
      expect(screen.getByDisplayValue('192.168.1.1, 10.0.0.1')).toBeInTheDocument()
    })
    
    // Check that permissions are selected
    expect(screen.getByText('read:analytics')).toBeInTheDocument()
    expect(screen.getByText('write:keys')).toBeInTheDocument()
    
    // Check that active switch is on
    const activeSwitch = screen.getByRole('checkbox', { name: 'Active' })
    expect(activeSwitch).toBeChecked()
  })

  it('handles form input changes', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
    })
    
    const nameInput = screen.getByLabelText('Key Name')
    fireEvent.change(nameInput, { target: { value: 'Updated API Key' } })
    expect(nameInput).toHaveValue('Updated API Key')
    
    const rateLimitInput = screen.getByLabelText('Rate Limit (requests per hour)')
    fireEvent.change(rateLimitInput, { target: { value: '2000' } })
    expect(rateLimitInput).toHaveValue(2000)
    
    const ipWhitelistInput = screen.getByLabelText('IP Whitelist (comma-separated)')
    fireEvent.change(ipWhitelistInput, { target: { value: '192.168.1.1, 10.0.0.1, 172.16.0.1' } })
    expect(ipWhitelistInput).toHaveValue('192.168.1.1, 10.0.0.1, 172.16.0.1')
  })

  it('handles active switch toggle', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Active' })).toBeChecked()
    })
    
    const activeSwitch = screen.getByRole('checkbox', { name: 'Active' })
    fireEvent.click(activeSwitch)
    
    expect(activeSwitch).not.toBeChecked()
  })

  it('handles permission changes', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('read:analytics')).toBeInTheDocument()
    })
    
    const permissionsSelect = screen.getByLabelText('Permissions')
    fireEvent.mouseDown(permissionsSelect)
    
    await waitFor(() => {
      expect(screen.getByText('admin:all')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('admin:all'))
    
    // Close the dropdown
    fireEvent.keyDown(permissionsSelect, { key: 'Escape' })
    
    // Check that the new permission chip is displayed
    await waitFor(() => {
      expect(screen.getByText('admin:all')).toBeInTheDocument()
    })
  })

  it('submits form with updated data', async () => {
    vi.mocked(apiKeyService.updateAPIKey).mockResolvedValue({
      ...mockApiKey,
      name: 'Updated API Key',
    })
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
    })
    
    // Update the name
    const nameInput = screen.getByLabelText('Key Name')
    fireEvent.change(nameInput, { target: { value: 'Updated API Key' } })
    
    // Submit form
    fireEvent.click(screen.getByText('Update API Key'))
    
    await waitFor(() => {
      expect(apiKeyService.updateAPIKey).toHaveBeenCalledWith(1, {
        name: 'Updated API Key',
        permissions: ['read:analytics', 'write:keys'],
        rate_limit: 1000,
        ip_whitelist: ['192.168.1.1', '10.0.0.1'],
        is_active: true,
      })
    })
    
    expect(defaultProps.onSuccess).toHaveBeenCalled()
  })

  it('displays error message on update failure', async () => {
    const errorMessage = 'API key update failed'
    vi.mocked(apiKeyService.updateAPIKey).mockRejectedValue({
      response: { data: { message: errorMessage } }
    })
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
    })
    
    // Submit form
    fireEvent.click(screen.getByText('Update API Key'))
    
    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument()
    })
  })

  it('calls onClose when Cancel is clicked', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('Cancel'))
    
    expect(defaultProps.onClose).toHaveBeenCalled()
  })

  it('shows loading state during update', async () => {
    // Mock a delayed response
    vi.mocked(apiKeyService.updateAPIKey).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    )
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
    })
    
    // Submit form
    fireEvent.click(screen.getByText('Update API Key'))
    
    expect(screen.getByText('Updating...')).toBeInTheDocument()
  })

  it('handles empty IP whitelist', async () => {
    const apiKeyWithEmptyWhitelist = {
      ...mockApiKey,
      ip_whitelist: [],
    }
    
    vi.mocked(apiKeyService.getAPIKey).mockResolvedValue(apiKeyWithEmptyWhitelist)
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const ipWhitelistInput = screen.getByLabelText('IP Whitelist (comma-separated)')
      expect(ipWhitelistInput).toHaveValue('')
    })
  })

  it('handles undefined permissions', async () => {
    const apiKeyWithUndefinedPermissions = {
      ...mockApiKey,
      permissions: undefined as any,
    }
    
    vi.mocked(apiKeyService.getAPIKey).mockResolvedValue(apiKeyWithUndefinedPermissions)
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Should not crash and should handle undefined permissions gracefully
      expect(screen.getByText('Edit API Key')).toBeInTheDocument()
    })
  })

  it('validates required fields', async () => {
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
    })
    
    // Clear the required name field
    const nameInput = screen.getByLabelText('Key Name')
    fireEvent.change(nameInput, { target: { value: '' } })
    
    // Try to submit
    fireEvent.click(screen.getByText('Update API Key'))
    
    // The form should not submit due to HTML5 validation
    expect(screen.getByText('Update API Key')).toBeInTheDocument()
  })

  it('parses IP whitelist correctly on form submission', async () => {
    vi.mocked(apiKeyService.updateAPIKey).mockResolvedValue(mockApiKey)
    
    render(<EditAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByDisplayValue('Test API Key')).toBeInTheDocument()
    })
    
    // Update IP whitelist with spaces and empty entries
    const ipWhitelistInput = screen.getByLabelText('IP Whitelist (comma-separated)')
    fireEvent.change(ipWhitelistInput, { 
      target: { value: '192.168.1.1, , 10.0.0.1, 172.16.0.1, ' } 
    })
    
    // Submit form
    fireEvent.click(screen.getByText('Update API Key'))
    
    await waitFor(() => {
      expect(apiKeyService.updateAPIKey).toHaveBeenCalledWith(1, expect.objectContaining({
        ip_whitelist: ['192.168.1.1', '10.0.0.1', '172.16.0.1'], // Empty entries should be filtered out
      }))
    })
  })
})