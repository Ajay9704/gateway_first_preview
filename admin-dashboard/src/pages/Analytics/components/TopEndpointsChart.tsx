import React from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { Box, CircularProgress, Typography } from '@mui/material'

interface TopEndpointsChartProps {
  data: Array<{
    endpoint: string
    requests: number
    avg_response_time: number
  }>
  loading: boolean
}

const TopEndpointsChart: React.FC<TopEndpointsChartProps> = ({ data, loading }) => {
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={300}>
        <CircularProgress />
      </Box>
    )
  }

  if (!data || data.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={300}>
        <Typography variant="body2" color="text.secondary">
          No data available
        </Typography>
      </Box>
    )
  }

  const formattedData = data.map((item) => ({
    ...item,
    endpoint: item.endpoint.length > 20 
      ? `${item.endpoint.substring(0, 20)}...` 
      : item.endpoint,
  }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={formattedData} layout="horizontal">
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis type="number" />
        <YAxis dataKey="endpoint" type="category" width={100} />
        <Tooltip
          formatter={(value: number, name: string) => [
            value,
            name === 'requests' ? 'Requests' : 'Avg Response Time (ms)',
          ]}
        />
        <Bar dataKey="requests" fill="#1976d2" />
      </BarChart>
    </ResponsiveContainer>
  )
}

export default TopEndpointsChart