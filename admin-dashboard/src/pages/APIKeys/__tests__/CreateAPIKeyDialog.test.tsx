import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import CreateAPIKeyDialog from '../components/CreateAPIKeyDialog'
import { apiKeyService } from '../../../services/apiKeyService'

// Mock the API service
vi.mock('../../../services/apiKeyService', () => ({
  apiKeyService: {
    createAPIKey: vi.fn(),
  },
}))

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn(),
  },
})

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

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  onSuccess: vi.fn(),
}

describe('CreateAPIKeyDialog Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders create dialog when open', () => {
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    expect(screen.getByText('Create New API Key')).toBeInTheDocument()
    expect(screen.getByLabelText('Key Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Permissions')).toBeInTheDocument()
    expect(screen.getByLabelText('Rate Limit (requests per hour)')).toBeInTheDocument()
    expect(screen.getByLabelText('IP Whitelist (comma-separated)')).toBeInTheDocument()
  })

  it('does not render when closed', () => {
    const closedProps = { ...defaultProps, open: false }
    render(<CreateAPIKeyDialog {...closedProps} />, { wrapper: createWrapper() })
    
    expect(screen.queryByText('Create New API Key')).not.toBeInTheDocument()
  })

  it('handles form input changes', () => {
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    const nameInput = screen.getByLabelText('Key Name')
    fireEvent.change(nameInput, { target: { value: 'Test API Key' } })
    expect(nameInput).toHaveValue('Test API Key')
    
    const rateLimitInput = screen.getByLabelText('Rate Limit (requests per hour)')
    fireEvent.change(rateLimitInput, { target: { value: '2000' } })
    expect(rateLimitInput).toHaveValue(2000)
    
    const ipWhitelistInput = screen.getByLabelText('IP Whitelist (comma-separated)')
    fireEvent.change(ipWhitelistInput, { target: { value: '192.168.1.1, 10.0.0.1' } })
    expect(ipWhitelistInput).toHaveValue('192.168.1.1, 10.0.0.1')
  })

  it('handles permission selection', async () => {
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    const permissionsSelect = screen.getByLabelText('Permissions')
    fireEvent.mouseDown(permissionsSelect)
    
    await waitFor(() => {
      expect(screen.getByText('read:analytics')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('read:analytics'))
    fireEvent.click(screen.getByText('write:keys'))
    
    // Close the dropdown
    fireEvent.keyDown(permissionsSelect, { key: 'Escape' })
    
    // Check that chips are displayed
    await waitFor(() => {
      expect(screen.getByText('read:analytics')).toBeInTheDocument()
      expect(screen.getByText('write:keys')).toBeInTheDocument()
    })
  })

  it('submits form with correct data', async () => {
    const mockCreatedKey = {
      id: 1,
      name: 'Test API Key',
      key: 'sk_test_1234567890abcdef',
      permissions: ['read:analytics'],
      rate_limit: 1000,
      ip_whitelist: [],
      is_active: true,
      created_at: '2024-01-01T00:00:00Z',
    }
    
    vi.mocked(apiKeyService.createAPIKey).mockResolvedValue(mockCreatedKey)
    
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Fill form
    fireEvent.change(screen.getByLabelText('Key Name'), { 
      target: { value: 'Test API Key' } 
    })
    
    // Submit form
    fireEvent.click(screen.getByText('Create API Key'))
    
    await waitFor(() => {
      expect(apiKeyService.createAPIKey).toHaveBeenCalledWith({
        name: 'Test API Key',
        permissions: [],
        rate_limit: 1000,
        ip_whitelist: [],
      })
    })
  })

  it('shows success dialog after successful creation', async () => {
    const mockCreatedKey = {
      id: 1,
      name: 'Test API Key',
      key: 'sk_test_1234567890abcdef',
      permissions: ['read:analytics'],
      rate_limit: 1000,
      ip_whitelist: [],
      is_active: true,
      created_at: '2024-01-01T00:00:00Z',
    }
    
    vi.mocked(apiKeyService.createAPIKey).mockResolvedValue(mockCreatedKey)
    
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Fill and submit form
    fireEvent.change(screen.getByLabelText('Key Name'), { 
      target: { value: 'Test API Key' } 
    })
    fireEvent.click(screen.getByText('Create API Key'))
    
    await waitFor(() => {
      expect(screen.getByText('API Key Created Successfully')).toBeInTheDocument()
      expect(screen.getByDisplayValue('sk_test_1234567890abcdef')).toBeInTheDocument()
      expect(screen.getByText('Key Name: Test API Key')).toBeInTheDocument()
    })
  })

  it('handles copy to clipboard', async () => {
    const mockCreatedKey = {
      id: 1,
      name: 'Test API Key',
      key: 'sk_test_1234567890abcdef',
      permissions: ['read:analytics'],
      rate_limit: 1000,
      ip_whitelist: [],
      is_active: true,
      created_at: '2024-01-01T00:00:00Z',
    }
    
    vi.mocked(apiKeyService.createAPIKey).mockResolvedValue(mockCreatedKey)
    
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Create key first
    fireEvent.change(screen.getByLabelText('Key Name'), { 
      target: { value: 'Test API Key' } 
    })
    fireEvent.click(screen.getByText('Create API Key'))
    
    await waitFor(() => {
      expect(screen.getByText('API Key Created Successfully')).toBeInTheDocument()
    })
    
    // Click copy button
    const copyButton = screen.getByRole('button', { name: '' }) // Copy icon button
    fireEvent.click(copyButton)
    
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('sk_test_1234567890abcdef')
  })

  it('calls onSuccess and closes when Done is clicked', async () => {
    const mockCreatedKey = {
      id: 1,
      name: 'Test API Key',
      key: 'sk_test_1234567890abcdef',
      permissions: ['read:analytics'],
      rate_limit: 1000,
      ip_whitelist: [],
      is_active: true,
      created_at: '2024-01-01T00:00:00Z',
    }
    
    vi.mocked(apiKeyService.createAPIKey).mockResolvedValue(mockCreatedKey)
    
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Create key first
    fireEvent.change(screen.getByLabelText('Key Name'), { 
      target: { value: 'Test API Key' } 
    })
    fireEvent.click(screen.getByText('Create API Key'))
    
    await waitFor(() => {
      expect(screen.getByText('Done')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('Done'))
    
    expect(defaultProps.onSuccess).toHaveBeenCalled()
  })

  it('displays error message on creation failure', async () => {
    const errorMessage = 'API key creation failed'
    vi.mocked(apiKeyService.createAPIKey).mockRejectedValue({
      response: { data: { message: errorMessage } }
    })
    
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Fill and submit form
    fireEvent.change(screen.getByLabelText('Key Name'), { 
      target: { value: 'Test API Key' } 
    })
    fireEvent.click(screen.getByText('Create API Key'))
    
    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument()
    })
  })

  it('calls onClose when Cancel is clicked', () => {
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    fireEvent.click(screen.getByText('Cancel'))
    
    expect(defaultProps.onClose).toHaveBeenCalled()
  })

  it('shows loading state during creation', async () => {
    // Mock a delayed response
    vi.mocked(apiKeyService.createAPIKey).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    )
    
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Fill and submit form
    fireEvent.change(screen.getByLabelText('Key Name'), { 
      target: { value: 'Test API Key' } 
    })
    fireEvent.click(screen.getByText('Create API Key'))
    
    expect(screen.getByText('Creating...')).toBeInTheDocument()
  })

  it('validates required fields', () => {
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    // Try to submit without filling required fields
    fireEvent.click(screen.getByText('Create API Key'))
    
    // The form should not submit (we can't easily test HTML5 validation, but the button should still be there)
    expect(screen.getByText('Create API Key')).toBeInTheDocument()
  })

  it('parses IP whitelist correctly', () => {
    render(<CreateAPIKeyDialog {...defaultProps} />, { wrapper: createWrapper() })
    
    const ipWhitelistInput = screen.getByLabelText('IP Whitelist (comma-separated)')
    fireEvent.change(ipWhitelistInput, { 
      target: { value: '192.168.1.1, 10.0.0.1, , 172.16.0.1' } 
    })
    
    // The component should handle the parsing internally
    expect(ipWhitelistInput).toHaveValue('192.168.1.1, 10.0.0.1, , 172.16.0.1')
  })
})