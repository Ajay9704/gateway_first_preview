import React from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { Box, CircularProgress } from '@mui/material'
import { format } from 'date-fns'
import { MetricsData } from '../../../services/analyticsService'

interface MetricsChartProps {
  data: MetricsData[]
  loading: boolean
}

const MetricsChart: React.FC<MetricsChartProps> = ({ data, loading }) => {
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={300}>
        <CircularProgress />
      </Box>
    )
  }

  const formattedData = data.map((item) => ({
    ...item,
    time: format(new Date(item.timestamp), 'HH:mm'),
  }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={formattedData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis yAxisId="left" />
        <YAxis yAxisId="right" orientation="right" />
        <Tooltip
          labelFormatter={(value) => `Time: ${value}`}
          formatter={(value: number, name: string) => [
            value,
            name === 'requests' ? 'Requests' : 
            name === 'errors' ? 'Errors' : 'Response Time (ms)',
          ]}
        />
        <Legend />
        <Line
          yAxisId="left"
          type="monotone"
          dataKey="requests"
          stroke="#1976d2"
          strokeWidth={2}
          dot={false}
          name="Requests"
        />
        <Line
          yAxisId="left"
          type="monotone"
          dataKey="errors"
          stroke="#d32f2f"
          strokeWidth={2}
          dot={false}
          name="Errors"
        />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="response_time"
          stroke="#ff9800"
          strokeWidth={2}
          dot={false}
          name="Response Time (ms)"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

export default MetricsChart