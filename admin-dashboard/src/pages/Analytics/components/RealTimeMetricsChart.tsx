import React, { useState, useEffect, useRef } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
  ChartData,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Chip,
} from '@mui/material'
import { format } from 'date-fns'
import { websocketService } from '../../../services/websocketService'
import { MetricsData } from '../../../services/analyticsService'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

interface RealTimeMetricsChartProps {
  initialData: MetricsData[]
  title: string
  height?: number
}

const RealTimeMetricsChart: React.FC<RealTimeMetricsChartProps> = ({
  initialData,
  title,
  height = 400,
}) => {
  const [data, setData] = useState<MetricsData[]>(initialData)
  const [isRealTime, setIsRealTime] = useState(true)
  const [timeRange, setTimeRange] = useState(50) // Number of data points to show
  const [isConnected, setIsConnected] = useState(false)
  const chartRef = useRef<ChartJS<'line'>>(null)

  useEffect(() => {
    if (isRealTime) {
      // Connect to WebSocket for real-time updates
      websocketService.connect().catch(console.error)

      const unsubscribeMetrics = websocketService.subscribe('metrics_update', (newData: MetricsData) => {
        setData(prevData => {
          const updatedData = [...prevData, newData]
          // Keep only the last N data points
          return updatedData.slice(-timeRange)
        })
      })

      const unsubscribeConnection = websocketService.subscribe('connection_status', (status: { connected: boolean }) => {
        setIsConnected(status.connected)
      })

      return () => {
        unsubscribeMetrics()
        unsubscribeConnection()
      }
    }
  }, [isRealTime, timeRange])

  const chartData: ChartData<'line'> = {
    labels: data.map(item => format(new Date(item.timestamp), 'HH:mm:ss')),
    datasets: [
      {
        label: 'Requests/min',
        data: data.map(item => item.requests),
        borderColor: 'rgb(25, 118, 210)',
        backgroundColor: 'rgba(25, 118, 210, 0.1)',
        tension: 0.4,
        fill: true,
        yAxisID: 'y',
      },
      {
        label: 'Errors/min',
        data: data.map(item => item.errors),
        borderColor: 'rgb(211, 47, 47)',
        backgroundColor: 'rgba(211, 47, 47, 0.1)',
        tension: 0.4,
        fill: true,
        yAxisID: 'y',
      },
      {
        label: 'Avg Response Time (ms)',
        data: data.map(item => item.response_time),
        borderColor: 'rgb(255, 152, 0)',
        backgroundColor: 'rgba(255, 152, 0, 0.1)',
        tension: 0.4,
        fill: false,
        yAxisID: 'y1',
      },
    ],
  }

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index' as const,
      intersect: false,
    },
    plugins: {
      legend: {
        position: 'top' as const,
      },
      tooltip: {
        callbacks: {
          title: (context) => {
            const index = context[0].dataIndex
            return format(new Date(data[index].timestamp), 'MMM dd, yyyy HH:mm:ss')
          },
        },
      },
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: 'Time',
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: true,
          text: 'Requests/Errors per minute',
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: true,
          text: 'Response Time (ms)',
        },
        grid: {
          drawOnChartArea: false,
        },
      },
    },
    animation: {
      duration: isRealTime ? 750 : 0,
    },
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">{title}</Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Chip
              label={isConnected ? 'Connected' : 'Disconnected'}
              color={isConnected ? 'success' : 'error'}
              size="small"
              variant="outlined"
            />
            
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Time Range</InputLabel>
              <Select
                value={timeRange}
                label="Time Range"
                onChange={(e) => setTimeRange(Number(e.target.value))}
              >
                <MenuItem value={25}>Last 25 points</MenuItem>
                <MenuItem value={50}>Last 50 points</MenuItem>
                <MenuItem value={100}>Last 100 points</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={
                <Switch
                  checked={isRealTime}
                  onChange={(e) => setIsRealTime(e.target.checked)}
                />
              }
              label="Real-time"
            />
          </Box>
        </Box>

        <Box sx={{ height }}>
          <Line ref={chartRef} data={chartData} options={options} />
        </Box>
      </CardContent>
    </Card>
  )
}

export default RealTimeMetricsChart