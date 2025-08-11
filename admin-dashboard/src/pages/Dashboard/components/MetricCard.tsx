import React from 'react'
import { Card, CardContent, Typography, Box } from '@mui/material'

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success'
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  color = 'primary',
}) => {
  return (
    <Card>
      <CardContent>
        <Typography color="text.secondary" gutterBottom variant="body2">
          {title}
        </Typography>
        <Typography variant="h4" component="div" color={`${color}.main`}>
          {value}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}

export default MetricCard