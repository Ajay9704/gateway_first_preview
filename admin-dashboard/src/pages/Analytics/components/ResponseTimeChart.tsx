import React, { useState } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'
import {
  Box,
  Card,
  CardContent,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
} from '@mui/material'
import { format } from 'date-fns'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
)

interface ResponseTimeData {
  timestamp: string
  avg_response_time: number
  p50_response_time: number
  p95_response_time: number
  p99_response_time: number
  endpoint: string
}

interface ResponseTimeChartProps {
  data: ResponseTimeData[]
  loading: boolean
  height?: number
}

const ResponseTimeChart: React.FC<ResponseTimeChartProps> = ({
  data,
  loading,
  height = 400,
}) => {
  const [chartType, setChartType] = useState<'line' | 'bar'>('line')
  const [metric, setMetric] = useState<'avg' | 'percentiles'>('avg')
  const [selectedEndpoint, setSelectedEndpoint] = useState<string>('all')

  const endpoints = Array.from(new Set(data.map(item => item.endpoint)))
  const filteredData = selectedEndpoint === 'all' 
    ? data 
    : data.filter(item => item.endpoint === selectedEndpoint)

  const getChartData = () => {
    const labels = filteredData.map(item => format(new Date(item.timestamp), 'HH:mm'))
    
    if (metric === 'avg') {
      return {
        labels,
        datasets: [
          {
            label: 'Average Response Time (ms)',
            data: filteredData.map(item => item.avg_response_time),
            borderColor: 'rgb(25, 118, 210)',
            backgroundColor: chartType === 'bar' ? 'rgba(25, 118, 210, 0.8)' : 'rgba(25, 118, 210, 0.1)',
            tension: 0.4,
            fill: chartType === 'line',
          },
        ],
      }
    } else {
      return {
        labels,
        datasets: [
          {
            label: 'P50 (Median)',
            data: filteredData.map(item => item.p50_response_time),
            borderColor: 'rgb(76, 175, 80)',
            backgroundColor: chartType === 'bar' ? 'rgba(76, 175, 80, 0.8)' : 'rgba(76, 175, 80, 0.1)',
            tension: 0.4,
            fill: false,
          },
          {
            label: 'P95',
            data: filteredData.map(item => item.p95_response_time),
            borderColor: 'rgb(255, 152, 0)',
            backgroundColor: chartType === 'bar' ? 'rgba(255, 152, 0, 0.8)' : 'rgba(255, 152, 0, 0.1)',
            tension: 0.4,
            fill: false,
          },
          {
            label: 'P99',
            data: filteredData.map(item => item.p99_response_time),
            borderColor: 'rgb(244, 67, 54)',
            backgroundColor: chartType === 'bar' ? 'rgba(244, 67, 54, 0.8)' : 'rgba(244, 67, 54, 0.1)',
            tension: 0.4,
            fill: false,
          },
        ],
      }
    }
  }

  const options: ChartOptions<'line' | 'bar'> = {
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
            return format(new Date(filteredData[index].timestamp), 'MMM dd, yyyy HH:mm')
          },
          afterTitle: (context) => {
            const index = context[0].dataIndex
            return selectedEndpoint === 'all' ? '' : `Endpoint: ${filteredData[index].endpoint}`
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
        display: true,
        title: {
          display: true,
          text: 'Response Time (ms)',
        },
        beginAtZero: true,
      },
    },
  }

  const chartData = getChartData()

  if (loading) {
    return (
      <Card>
        <CardContent>
          <Box display="flex" justifyContent="center" alignItems="center" height={height}>
            <Typography>Loading response time data...</Typography>
          </Box>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Response Time Analysis</Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Endpoint</InputLabel>
              <Select
                value={selectedEndpoint}
                label="Endpoint"
                onChange={(e) => setSelectedEndpoint(e.target.value)}
              >
                <MenuItem value="all">All Endpoints</MenuItem>
                {endpoints.map(endpoint => (
                  <MenuItem key={endpoint} value={endpoint}>
                    {endpoint.length > 20 ? `${endpoint.substring(0, 20)}...` : endpoint}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <ToggleButtonGroup
              value={metric}
              exclusive
              onChange={(_, value) => value && setMetric(value)}
              size="small"
            >
              <ToggleButton value="avg">Average</ToggleButton>
              <ToggleButton value="percentiles">Percentiles</ToggleButton>
            </ToggleButtonGroup>

            <ToggleButtonGroup
              value={chartType}
              exclusive
              onChange={(_, value) => value && setChartType(value)}
              size="small"
            >
              <ToggleButton value="line">Line</ToggleButton>
              <ToggleButton value="bar">Bar</ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </Box>

        <Box sx={{ mb: 2 }}>
          <Chip
            label={`${filteredData.length} data points`}
            size="small"
            variant="outlined"
          />
        </Box>

        <Box sx={{ height }}>
          {chartType === 'line' ? (
            <Line data={chartData} options={options} />
          ) : (
            <Bar data={chartData} options={options} />
          )}
        </Box>
      </CardContent>
    </Card>
  )
}

export default ResponseTimeChart