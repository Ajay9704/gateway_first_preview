import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import ReportExporter from '../components/ReportExporter'
import { analyticsService } from '../../../services/analyticsService'

// Mock date picker
vi.mock('@mui/x-date-pickers/DatePicker', () => ({
  DatePicker: ({ label, value, onChange }: any) => (
    <input
      data-testid={`date-picker-${label.toLowerCase().replace(' ', '-')}`}
      value={value?.toISOString().split('T')[0] || ''}
      onChange={(e) => onChange(new Date(e.target.value))}
    />
  )
}))

vi.mock('@mui/x-date-pickers/LocalizationProvider', () => ({
  LocalizationProvider: ({ children }: any) => <div>{children}</div>
}))

vi.mock('@mui/x-date-pickers/AdapterDateFns', () => ({
  AdapterDateFns: {}
}))

vi.mock('../../../services/analyticsService')

const mockAnalyticsService = analyticsService as any

// Mock URL.createObjectURL and related APIs
Object.defineProperty(window, 'URL', {
  value: {
    createObjectURL: vi.fn(() => 'mock-url'),
    revokeObjectURL: vi.fn(),
  },
})

// Mock document.createElement and appendChild
const mockAnchorElement = {
  style: { display: '' },
  href: '',
  download: '',
  click: vi.fn(),
}

Object.defineProperty(document, 'createElement', {
  value: vi.fn(() => mockAnchorElement),
})

Object.defineProperty(document.body, 'appendChild', {
  value: vi.fn(),
})

describe('ReportExporter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    mockAnalyticsService.exportReport = vi.fn().mockResolvedValue(new Blob(['test data']))
    mockAnalyticsService.emailReport = vi.fn().mockResolvedValue(undefined)
  })

  it('renders export form with default values', () => {
    render(<ReportExporter />)

    expect(screen.getByText('Export Analytics Report')).toBeInTheDocument()
    expect(screen.getByDisplayValue('csv')).toBeInTheDocument()
    expect(screen.getByDisplayValue('day')).toBeInTheDocument()
    expect(screen.getByText('Download Report')).toBeInTheDocument()
    expect(screen.getByText('Email Report')).toBeInTheDocument()
  })

  it('displays available metrics checkboxes', () => {
    render(<ReportExporter />)

    expect(screen.getByLabelText('Request Count')).toBeInTheDocument()
    expect(screen.getByLabelText('Error Count')).toBeInTheDocument()
    expect(screen.getByLabelText('Response Time')).toBeInTheDocument()
    expect(screen.getByLabelText('Bandwidth Usage')).toBeInTheDocument()
    expect(screen.getByLabelText('Unique Users')).toBeInTheDocument()
    expect(screen.getByLabelText('Top Endpoints')).toBeInTheDocument()
    expect(screen.getByLabelText('Error Breakdown')).toBeInTheDocument()
    expect(screen.getByLabelText('Geographic Data')).toBeInTheDocument()
  })

  it('has default metrics selected', () => {
    render(<ReportExporter />)

    expect(screen.getByLabelText('Request Count')).toBeChecked()
    expect(screen.getByLabelText('Error Count')).toBeChecked()
    expect(screen.getByLabelText('Response Time')).toBeChecked()
    expect(screen.getByLabelText('Bandwidth Usage')).not.toBeChecked()
  })

  it('allows toggling metrics selection', async () => {
    render(<ReportExporter />)

    const bandwidthCheckbox = screen.getByLabelText('Bandwidth Usage')
    expect(bandwidthCheckbox).not.toBeChecked()

    fireEvent.click(bandwidthCheckbox)
    expect(bandwidthCheckbox).toBeChecked()

    fireEvent.click(bandwidthCheckbox)
    expect(bandwidthCheckbox).not.toBeChecked()
  })

  it('updates metrics count chip when selections change', async () => {
    render(<ReportExporter />)

    // Initially 3 metrics selected
    expect(screen.getByText('3 metrics selected')).toBeInTheDocument()

    // Add one more metric
    fireEvent.click(screen.getByLabelText('Bandwidth Usage'))

    await waitFor(() => {
      expect(screen.getByText('4 metrics selected')).toBeInTheDocument()
    })
  })

  it('changes format selection', async () => {
    render(<ReportExporter />)

    const formatSelect = screen.getByLabelText('Format')
    fireEvent.mouseDown(formatSelect)

    const pdfOption = screen.getByText('PDF')
    fireEvent.click(pdfOption)

    await waitFor(() => {
      expect(screen.getByDisplayValue('pdf')).toBeInTheDocument()
    })
  })

  it('changes group by selection', async () => {
    render(<ReportExporter />)

    const groupBySelect = screen.getByLabelText('Group By')
    fireEvent.mouseDown(groupBySelect)

    const hourOption = screen.getByText('Hour')
    fireEvent.click(hourOption)

    await waitFor(() => {
      expect(screen.getByDisplayValue('hour')).toBeInTheDocument()
    })
  })

  it('updates date range', async () => {
    render(<ReportExporter />)

    const startDateInput = screen.getByTestId('date-picker-start-date')
    fireEvent.change(startDateInput, { target: { value: '2024-01-01' } })

    const endDateInput = screen.getByTestId('date-picker-end-date')
    fireEvent.change(endDateInput, { target: { value: '2024-01-07' } })

    await waitFor(() => {
      expect(screen.getByText('7 days')).toBeInTheDocument()
    })
  })

  it('downloads report when download button is clicked', async () => {
    render(<ReportExporter />)

    const downloadButton = screen.getByText('Download Report')
    fireEvent.click(downloadButton)

    await waitFor(() => {
      expect(mockAnalyticsService.exportReport).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        'csv',
        expect.objectContaining({
          includeMetrics: ['requests', 'errors', 'response_time'],
          groupBy: 'day'
        })
      )
    })

    expect(window.URL.createObjectURL).toHaveBeenCalled()
    expect(mockAnchorElement.click).toHaveBeenCalled()
  })

  it('sends email report when email button is clicked', async () => {
    render(<ReportExporter />)

    // Set email address
    const emailInput = screen.getByLabelText('Email To (optional)')
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } })

    const emailButton = screen.getByText('Email Report')
    fireEvent.click(emailButton)

    await waitFor(() => {
      expect(mockAnalyticsService.emailReport).toHaveBeenCalledWith(
        expect.objectContaining({
          emailTo: 'test@example.com',
          format: 'csv',
          includeMetrics: ['requests', 'errors', 'response_time'],
          groupBy: 'day',
          deliveryMethod: 'email'
        })
      )
    })
  })

  it('shows error when no metrics are selected', async () => {
    render(<ReportExporter />)

    // Uncheck all default metrics
    fireEvent.click(screen.getByLabelText('Request Count'))
    fireEvent.click(screen.getByLabelText('Error Count'))
    fireEvent.click(screen.getByLabelText('Response Time'))

    const downloadButton = screen.getByText('Download Report')
    fireEvent.click(downloadButton)

    await waitFor(() => {
      expect(screen.getByText('Please select at least one metric to include in the report.')).toBeInTheDocument()
    })
  })

  it('shows error when email is required but not provided', async () => {
    render(<ReportExporter />)

    const emailButton = screen.getByText('Email Report')
    fireEvent.click(emailButton)

    await waitFor(() => {
      expect(screen.getByText('Please provide an email address for delivery.')).toBeInTheDocument()
    })
  })

  it('disables email button when no email is provided', () => {
    render(<ReportExporter />)

    const emailButton = screen.getByText('Email Report')
    expect(emailButton).toBeDisabled()
  })

  it('enables email button when email is provided', async () => {
    render(<ReportExporter />)

    const emailInput = screen.getByLabelText('Email To (optional)')
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } })

    await waitFor(() => {
      const emailButton = screen.getByText('Email Report')
      expect(emailButton).not.toBeDisabled()
    })
  })

  it('shows loading state during export', async () => {
    mockAnalyticsService.exportReport = vi.fn().mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve(new Blob(['test'])), 1000))
    )

    render(<ReportExporter />)

    const downloadButton = screen.getByText('Download Report')
    fireEvent.click(downloadButton)

    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('shows success message after successful download', async () => {
    render(<ReportExporter />)

    const downloadButton = screen.getByText('Download Report')
    fireEvent.click(downloadButton)

    await waitFor(() => {
      expect(screen.getByText('Report downloaded successfully!')).toBeInTheDocument()
    })
  })

  it('shows success message after successful email', async () => {
    render(<ReportExporter />)

    const emailInput = screen.getByLabelText('Email To (optional)')
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } })

    const emailButton = screen.getByText('Email Report')
    fireEvent.click(emailButton)

    await waitFor(() => {
      expect(screen.getByText('Report sent to test@example.com successfully!')).toBeInTheDocument()
    })
  })

  it('shows error message when export fails', async () => {
    mockAnalyticsService.exportReport = vi.fn().mockRejectedValue(new Error('Export failed'))

    render(<ReportExporter />)

    const downloadButton = screen.getByText('Download Report')
    fireEvent.click(downloadButton)

    await waitFor(() => {
      expect(screen.getByText('Failed to export report. Please try again.')).toBeInTheDocument()
    })
  })

  it('calculates estimated file size', () => {
    render(<ReportExporter />)

    // Should show estimated size based on date range and metrics
    expect(screen.getByText(/Estimated size:/)).toBeInTheDocument()
  })

  it('includes tenant ID when provided', async () => {
    render(<ReportExporter tenantId="tenant-123" />)

    const downloadButton = screen.getByText('Download Report')
    fireEvent.click(downloadButton)

    await waitFor(() => {
      expect(mockAnalyticsService.exportReport).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        'csv',
        expect.objectContaining({
          tenantId: 'tenant-123'
        })
      )
    })
  })
})