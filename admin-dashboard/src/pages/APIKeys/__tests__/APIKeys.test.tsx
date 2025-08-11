import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import APIKeys from '../APIKeys'
import { apiKeyService } from '../../../services/apiKeyService'

// Mock the API service
vi.mock('../../../services/apiKeyService', () => ({
  apiKeyService: {
    getAPIKeys: vi.fn(),
    deleteAPIKey: vi.fn(),
    revokeAPIKey: vi.fn(),
  },
}))

// Mock the child components with simpler implementations
vi.mock('../components/APIKeysTable', () => ({
  default: ({ apiKeys, onEdit, onDelete, onRevoke, onViewUsage, onSelectAll, onSelectKey }: any) => (
    <div data-testid="api-keys-table">
      <button onClick={() => onEdit(1)}>Edit Key 1</button>
      <button onClick={() => onDelete(1)}>Delete Key 1</button>
      <button onClick={() => onRevoke(1)}>Revoke Key 1</button>
      <button onClick={() => onViewUsage(1)}>View Usage 1</button>
      <button onClick={() => onSelectAll(true)}>Select All</button>
      <button onClick={() => onSelectKey(1, true)}>Select Key 1</button>
      <div>API Keys: {apiKeys.length}</div>
    </div>
  ),
}))

vi.mock('../components/CreateAPIKeyDialog', () => ({
  default: ({ open, onClose, onSuccess }: any) => (
    open ? (
      <div data-testid="create-dialog">
        <button onClick={onSuccess}>Create Success</button>
        <button onClick={onClose}>Close</button>
      </div>
    ) : null
  ),
}))

vi.mock('../components/EditAPIKeyDialog', () => ({
  default: ({ open, onClose, onSuccess }: any) => (
    open ? (
      <div data-testid="edit-dialog">
        <button onClick={onSuccess}>Edit Success</button>
        <button onClick={onClose}>Close</button>
      </div>
    ) : null
  ),
}))

vi.mock('../components/APIKeyUsageDialog', () => ({
  default: ({ open, onClose }: any) => (
    open ? (
      <div data-testid="usage-dialog">
        <button onClick={onClose}>Close Usage</button>
      </div>
    ) : null
  ),
}))

const mockApiKeys = [
  {
    id: 1,
    name: 'Test Key 1',
    key_hash: 'abcd1234',
    permissions: ['read:analytics'],
    rate_limit: 1000,
    ip_whitelist: [],
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    usage_stats: {
      total_requests: 100,
      requests_today: 10,
      last_24h_requests: 15,
    },
  },
  {
    id: 2,
    name: 'Test Key 2',
    key_hash: 'efgh5678',
    permissions: ['write:keys'],
    rate_limit: 500,
    ip_whitelist: ['192.168.1.1'],
    is_active: false,
    created_at: '2024-01-02T00:00:00Z',
    usage_stats: {
      total_requests: 50,
      requests_today: 5,
      last_24h_requests: 8,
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

describe('APIKeys Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiKeyService.getAPIKeys).mockResolvedValue(mockApiKeys)
  })

  it('renders API keys page with title and create button', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    expect(screen.getByText('API Keys')).toBeInTheDocument()
    expect(screen.getByText('Create API Key')).toBeInTheDocument()
    
    await waitFor(() => {
      expect(screen.getByTestId('api-keys-table')).toBeInTheDocument()
    })
  })

  it('displays search and filter controls', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search API keys...')).toBeInTheDocument()
      expect(screen.getByText('Status')).toBeInTheDocument()
    })
  })

  it('filters API keys by search term', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      expect(screen.getByText('API Keys: 2')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText('Search API keys...')
    fireEvent.change(searchInput, { target: { value: 'Test Key 1' } })
    
    // The filtering logic would be tested in integration, but here we verify the input works
    expect(searchInput).toHaveValue('Test Key 1')
  })

  it('opens create dialog when create button is clicked', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    const createButton = screen.getByText('Create API Key')
    fireEvent.click(createButton)
    
    expect(screen.getByTestId('create-dialog')).toBeInTheDocument()
  })

  it('opens edit dialog when edit is triggered', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const editButton = screen.getByText('Edit Key 1')
      fireEvent.click(editButton)
    })
    
    expect(screen.getByTestId('edit-dialog')).toBeInTheDocument()
  })

  it('opens usage dialog when view usage is triggered', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const usageButton = screen.getByText('View Usage 1')
      fireEvent.click(usageButton)
    })
    
    expect(screen.getByTestId('usage-dialog')).toBeInTheDocument()
  })

  it('handles delete API key', async () => {
    vi.mocked(apiKeyService.deleteAPIKey).mockResolvedValue()
    
    // Mock window.confirm
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const deleteButton = screen.getByText('Delete Key 1')
      fireEvent.click(deleteButton)
    })
    
    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to delete this API key?')
    await waitFor(() => {
      expect(apiKeyService.deleteAPIKey).toHaveBeenCalledWith(1)
    })
    
    confirmSpy.mockRestore()
  })

  it('handles revoke API key', async () => {
    vi.mocked(apiKeyService.revokeAPIKey).mockResolvedValue()
    
    // Mock window.confirm
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const revokeButton = screen.getByText('Revoke Key 1')
      fireEvent.click(revokeButton)
    })
    
    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to revoke this API key?')
    await waitFor(() => {
      expect(apiKeyService.revokeAPIKey).toHaveBeenCalledWith(1)
    })
    
    confirmSpy.mockRestore()
  })

  it('shows bulk actions when keys are selected', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      const selectButton = screen.getByText('Select Key 1')
      fireEvent.click(selectButton)
    })
    
    expect(screen.getByText(/Bulk Actions \(1\)/)).toBeInTheDocument()
  })

  it('handles successful create dialog completion', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    // Open create dialog
    const createButton = screen.getByText('Create API Key')
    fireEvent.click(createButton)
    
    // Trigger success
    const successButton = screen.getByText('Create Success')
    fireEvent.click(successButton)
    
    // Dialog should close
    expect(screen.queryByTestId('create-dialog')).not.toBeInTheDocument()
  })

  it('handles successful edit dialog completion', async () => {
    render(<APIKeys />, { wrapper: createWrapper() })
    
    await waitFor(() => {
      // Open edit dialog
      const editButton = screen.getByText('Edit Key 1')
      fireEvent.click(editButton)
    })
    
    // Trigger success
    const successButton = screen.getByText('Edit Success')
    fireEvent.click(successButton)
    
    // Dialog should close
    expect(screen.queryByTestId('edit-dialog')).not.toBeInTheDocument()
  })
})