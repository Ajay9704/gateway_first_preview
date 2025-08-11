import React from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { format } from 'date-fns'
import { MetricsData } from '../../../services/analyticsService'

interface RecentActivityChartProps {
  data: MetricsData[]
}

const RecentActivityChart: React.FC<RecentActivityChartProps> = ({ data }) => {
  const formattedData = data.map((item) => ({
    ...item,
    time: format(new Date(item.timestamp), 'HH:mm'),
  }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={formattedData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis />
        <Tooltip
          labelFormatter={(value) => `Time: ${value}`}
          formatter={(value: number, name: string) => [
            value,
            name === 'requests' ? 'Requests' : name === 'errors' ? 'Errors' : 'Response Time (ms)',
          ]}
        />
        <Line
          type="monotone"
          dataKey="requests"
          stroke="#1976d2"
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="errors"
          stroke="#d32f2f"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

export default RecentActivityChart