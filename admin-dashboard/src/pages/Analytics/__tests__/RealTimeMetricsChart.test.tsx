import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import RealTimeMetricsChart from '../components/RealTimeMetricsChart'
import { websocketService } from '../../../services/websocketService'

// Mock Chart.js
vi.mock('react-chartjs-2', () => ({
  Line: ({ data, options }: any) => (
    <div data-testid="line-chart">
      <div data-testid="chart-data">{JSON.stringify(data)}</div>
      <div data-testid="chart-options">{JSON.stringify(options)}</div>
    </div>
  )
}))

vi.mock('chart.js', () => ({
  Chart: {
    register: vi.fn()
  },
  CategoryScale: {},
  LinearScale: {},
  PointElement: {},
  LineElement: {},
  Title: {},
  Tooltip: {},
  Legend: {}
}))

vi.mock('../../../services/websocketService')

const mockWebsocketService = websocketService as any

const mockInitialData = [
  {
    timestamp: '2024-01-01T10:00:00Z',
    requests: 100,
    errors: 5,
    response_time: 200
  },
  {
    timestamp: '2024-01-01T10:01:00Z',
    requests: 120,
    errors: 3,
    response_time: 180
  }
]

describe('RealTimeMetricsChart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    mockWebsocketService.connect = vi.fn().mockResolvedValue(undefined)
    mockWebsocketService.subscribe = vi.fn().mockReturnValue(() => {})
    mockWebsocketService.isConnected = false
  })

  it('renders chart with initial data', () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    expect(screen.getByText('Test Metrics')).toBeInTheDocument()
    expect(screen.getByTestId('line-chart')).toBeInTheDocument()
  })

  it('displays connection status', () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    expect(screen.getByText('Disconnected')).toBeInTheDocument()
  })

  it('connects to WebSocket when real-time is enabled', async () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    expect(mockWebsocketService.connect).toHaveBeenCalled()
    expect(mockWebsocketService.subscribe).toHaveBeenCalledWith(
      'metrics_update',
      expect.any(Function)
    )
    expect(mockWebsocketService.subscribe).toHaveBeenCalledWith(
      'connection_status',
      expect.any(Function)
    )
  })

  it('toggles real-time updates', async () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    const realTimeSwitch = screen.getByRole('checkbox')
    expect(realTimeSwitch).toBeChecked()

    fireEvent.click(realTimeSwitch)
    expect(realTimeSwitch).not.toBeChecked()
  })

  it('changes time range', async () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    const timeRangeSelect = screen.getByLabelText('Time Range')
    fireEvent.mouseDown(timeRangeSelect)

    const option100 = screen.getByText('Last 100 points')
    fireEvent.click(option100)

    await waitFor(() => {
      expect(screen.getByDisplayValue('100')).toBeInTheDocument()
    })
  })

  it('updates data when receiving WebSocket messages', async () => {
    let metricsCallback: (data: any) => void = () => {}
    
    mockWebsocketService.subscribe = vi.fn().mockImplementation((event, callback) => {
      if (event === 'metrics_update') {
        metricsCallback = callback
      }
      return () => {}
    })

    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    // Simulate receiving new data
    const newData = {
      timestamp: '2024-01-01T10:02:00Z',
      requests: 150,
      errors: 2,
      response_time: 160
    }

    metricsCallback(newData)

    await waitFor(() => {
      const chartData = screen.getByTestId('chart-data')
      expect(chartData.textContent).toContain('150') // New requests value
    })
  })

  it('updates connection status when WebSocket connects', async () => {
    let connectionCallback: (status: any) => void = () => {}
    
    mockWebsocketService.subscribe = vi.fn().mockImplementation((event, callback) => {
      if (event === 'connection_status') {
        connectionCallback = callback
      }
      return () => {}
    })

    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    // Initially disconnected
    expect(screen.getByText('Disconnected')).toBeInTheDocument()

    // Simulate connection
    connectionCallback({ connected: true })

    await waitFor(() => {
      expect(screen.getByText('Connected')).toBeInTheDocument()
    })
  })

  it('limits data points based on time range setting', async () => {
    let metricsCallback: (data: any) => void = () => {}
    
    mockWebsocketService.subscribe = vi.fn().mockImplementation((event, callback) => {
      if (event === 'metrics_update') {
        metricsCallback = callback
      }
      return () => {}
    })

    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    // Change time range to 25 points
    const timeRangeSelect = screen.getByLabelText('Time Range')
    fireEvent.mouseDown(timeRangeSelect)
    fireEvent.click(screen.getByText('Last 25 points'))

    // Add many data points
    for (let i = 0; i < 30; i++) {
      metricsCallback({
        timestamp: `2024-01-01T10:${i.toString().padStart(2, '0')}:00Z`,
        requests: 100 + i,
        errors: 1,
        response_time: 200
      })
    }

    await waitFor(() => {
      const chartData = JSON.parse(screen.getByTestId('chart-data').textContent || '{}')
      expect(chartData.labels).toHaveLength(25) // Should be limited to 25 points
    })
  })

  it('formats chart data correctly', () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    const chartData = JSON.parse(screen.getByTestId('chart-data').textContent || '{}')
    
    expect(chartData.datasets).toHaveLength(3) // requests, errors, response_time
    expect(chartData.datasets[0].label).toBe('Requests/min')
    expect(chartData.datasets[1].label).toBe('Errors/min')
    expect(chartData.datasets[2].label).toBe('Avg Response Time (ms)')
    
    expect(chartData.datasets[0].data).toEqual([100, 120])
    expect(chartData.datasets[1].data).toEqual([5, 3])
    expect(chartData.datasets[2].data).toEqual([200, 180])
  })

  it('configures chart options correctly', () => {
    render(
      <RealTimeMetricsChart
        initialData={mockInitialData}
        title="Test Metrics"
      />
    )

    const chartOptions = JSON.parse(screen.getByTestId('chart-options').textContent || '{}')
    
    expect(chartOptions.responsive).toBe(true)
    expect(chartOptions.maintainAspectRatio).toBe(false)
    expect(chartOptions.scales.y.position).toBe('left')
    expect(chartOptions.scales.y1.position).toBe('right')
    expect(chartOptions.animation.duration).toBe(750) // Real-time animation
  })
})