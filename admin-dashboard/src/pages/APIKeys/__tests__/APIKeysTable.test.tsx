import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import APIKeysTable from '../components/APIKeysTable'

const mockApiKeys = [
  {
    id: 1,
    name: 'Test Key 1',
    key_hash: 'abcd1234efgh5678',
    permissions: ['read:analytics'],
    rate_limit: 1000,
    ip_whitelist: [],
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    last_used_at: '2024-01-15T10:30:00Z',
    usage_stats: {
      total_requests: 1500,
      requests_today: 150,
      last_24h_requests: 200,
    },
  },
  {
    id: 2,
    name: 'Test Key 2',
    key_hash: 'ijkl9012mnop3456',
    permissions: ['write:keys', 'admin:all'],
    rate_limit: 500,
    ip_whitelist: ['192.168.1.1'],
    is_active: false,
    created_at: '2024-01-02T00:00:00Z',
    usage_stats: {
      total_requests: 750,
      requests_today: 25,
      last_24h_requests: 30,
    },
  },
]

const defaultProps = {
  apiKeys: mockApiKeys,
  loading: false,
  selectedKeys: [],
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onRevoke: vi.fn(),
  onViewUsage: vi.fn(),
  onSelectAll: vi.fn(),
  onSelectKey: vi.fn(),
}

describe('APIKeysTable Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders table with API keys data', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    expect(screen.getByText('Test Key 1')).toBeInTheDocument()
    expect(screen.getByText('Test Key 2')).toBeInTheDocument()
    expect(screen.getByText('abcd1234...')).toBeInTheDocument()
    expect(screen.getByText('ijkl9012...')).toBeInTheDocument()
  })

  it('displays correct status chips', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const activeChips = screen.getAllByText('Active')
    const inactiveChips = screen.getAllByText('Inactive')
    
    expect(activeChips).toHaveLength(1)
    expect(inactiveChips).toHaveLength(1)
  })

  it('displays rate limits correctly', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    expect(screen.getByText('1000/hour')).toBeInTheDocument()
    expect(screen.getByText('500/hour')).toBeInTheDocument()
  })

  it('displays usage statistics', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    expect(screen.getByText('1,500 total')).toBeInTheDocument()
    expect(screen.getByText('150 today')).toBeInTheDocument()
    expect(screen.getByText('750 total')).toBeInTheDocument()
    expect(screen.getByText('25 today')).toBeInTheDocument()
  })

  it('displays usage percentage bars for keys with rate limits', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    // Test Key 1: 150 requests today out of 1000 limit = 15%
    // Test Key 2: 25 requests today out of 500 limit = 5%
    // The percentage bars should be rendered (we can't easily test the exact percentage without more complex queries)
    expect(screen.getByText('15%')).toBeInTheDocument()
    expect(screen.getByText('5%')).toBeInTheDocument()
  })

  it('displays performance indicators', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    expect(screen.getByText('200 req/24h')).toBeInTheDocument()
    expect(screen.getByText('30 req/24h')).toBeInTheDocument()
  })

  it('displays formatted dates', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    expect(screen.getByText('Jan 15, 2024 10:30')).toBeInTheDocument()
    expect(screen.getByText('Jan 01, 2024')).toBeInTheDocument()
    expect(screen.getByText('Jan 02, 2024')).toBeInTheDocument()
  })

  it('handles select all checkbox', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const selectAllCheckbox = screen.getAllByRole('checkbox')[0] // First checkbox is select all
    fireEvent.click(selectAllCheckbox)
    
    expect(defaultProps.onSelectAll).toHaveBeenCalledWith(true)
  })

  it('handles individual key selection', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const keyCheckboxes = screen.getAllByRole('checkbox')
    const firstKeyCheckbox = keyCheckboxes[1] // Skip select all checkbox
    
    fireEvent.click(firstKeyCheckbox)
    
    expect(defaultProps.onSelectKey).toHaveBeenCalledWith(1, true)
  })

  it('shows selected state for selected keys', () => {
    const propsWithSelection = {
      ...defaultProps,
      selectedKeys: [1],
    }
    
    render(<APIKeysTable {...propsWithSelection} />)
    
    const keyCheckboxes = screen.getAllByRole('checkbox')
    const firstKeyCheckbox = keyCheckboxes[1] // Skip select all checkbox
    
    expect(firstKeyCheckbox).toBeChecked()
  })

  it('shows indeterminate state for select all when some keys selected', () => {
    const propsWithPartialSelection = {
      ...defaultProps,
      selectedKeys: [1], // Only one key selected out of two
    }
    
    render(<APIKeysTable {...propsWithPartialSelection} />)
    
    const selectAllCheckbox = screen.getAllByRole('checkbox')[0]
    expect(selectAllCheckbox).toHaveProperty('indeterminate', true)
  })

  it('calls onEdit when edit button is clicked', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const editButtons = screen.getAllByLabelText('Edit')
    fireEvent.click(editButtons[0])
    
    expect(defaultProps.onEdit).toHaveBeenCalledWith(1)
  })

  it('calls onDelete when delete button is clicked', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const deleteButtons = screen.getAllByLabelText('Delete')
    fireEvent.click(deleteButtons[0])
    
    expect(defaultProps.onDelete).toHaveBeenCalledWith(1)
  })

  it('calls onRevoke when revoke button is clicked for active keys', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const revokeButtons = screen.getAllByLabelText('Revoke')
    fireEvent.click(revokeButtons[0])
    
    expect(defaultProps.onRevoke).toHaveBeenCalledWith(1)
  })

  it('does not show revoke button for inactive keys', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    // Should only have one revoke button (for the active key)
    const revokeButtons = screen.getAllByLabelText('Revoke')
    expect(revokeButtons).toHaveLength(1)
  })

  it('calls onViewUsage when analytics button is clicked', () => {
    render(<APIKeysTable {...defaultProps} />)
    
    const analyticsButtons = screen.getAllByLabelText('View Usage Analytics')
    fireEvent.click(analyticsButtons[0])
    
    expect(defaultProps.onViewUsage).toHaveBeenCalledWith(1)
  })

  it('shows loading state', () => {
    const loadingProps = {
      ...defaultProps,
      loading: true,
    }
    
    render(<APIKeysTable {...loadingProps} />)
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('shows empty state when no API keys', () => {
    const emptyProps = {
      ...defaultProps,
      apiKeys: [],
    }
    
    render(<APIKeysTable {...emptyProps} />)
    
    expect(screen.getByText('No API keys found. Create your first API key to get started.')).toBeInTheDocument()
  })

  it('displays "Never" for keys that have never been used', () => {
    const keysWithNeverUsed = [
      {
        ...mockApiKeys[0],
        last_used_at: undefined,
      },
    ]
    
    const propsWithNeverUsed = {
      ...defaultProps,
      apiKeys: keysWithNeverUsed,
    }
    
    render(<APIKeysTable {...propsWithNeverUsed} />)
    
    expect(screen.getByText('Never')).toBeInTheDocument()
  })

  it('displays "No data" for keys without usage stats', () => {
    const keysWithoutStats = [
      {
        ...mockApiKeys[0],
        usage_stats: undefined,
      },
    ]
    
    const propsWithoutStats = {
      ...defaultProps,
      apiKeys: keysWithoutStats,
    }
    
    render(<APIKeysTable {...propsWithoutStats} />)
    
    expect(screen.getAllByText('No data')).toHaveLength(2) // One for usage, one for performance
  })
})