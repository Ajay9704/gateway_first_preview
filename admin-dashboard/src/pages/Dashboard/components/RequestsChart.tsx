import React from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

interface RequestsChartProps {
  data: Array<{
    time: string
    requests: number
    errors: number
  }>
}

const RequestsChart: React.FC<RequestsChartProps> = ({ data }) => {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis />
        <Tooltip />
        <Area
          type="monotone"
          dataKey="requests"
          stackId="1"
          stroke="#1976d2"
          fill="#1976d2"
          fillOpacity={0.6}
        />
        <Area
          type="monotone"
          dataKey="errors"
          stackId="1"
          stroke="#d32f2f"
          fill="#d32f2f"
          fillOpacity={0.6}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export default RequestsChart