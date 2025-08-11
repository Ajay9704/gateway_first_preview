import React, { useState } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
} from '@mui/material'
import {
  TrendingUp as TrendingUpIcon,
  Schedule as ScheduleIcon,
  Error as ErrorIcon,
  CheckCircle as SuccessIcon,
  Speed as SpeedIcon,
  Timeline as TimelineIcon,
} from '@mui/icons-material'
import { useQuery } from '@tanstack/react-query'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { apiKeyService } from '../../../services/apiKeyService'
import { format, subDays } from 'date-fns'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

interface APIKeyUsageDialogProps {
  open: boolean
  keyId: number
  onClose: () => void
}

const APIKeyUsageDialog: React.FC<APIKeyUsageDialogProps> = ({
  open,
  keyId,
  onClose,
}) => {
  const [period, setPeriod] = useState('7d')

  const { data: apiKey, isLoading: keyLoading } = useQuery({
    queryKey: ['api-key', keyId],
    queryFn: () => apiKeyService.getAPIKey(keyId),
    enabled: open && !!keyId,
  })

  const { data: usageData, isLoading: usageLoading } = useQuery({
    queryKey: ['api-key-usage', keyId, period],
    queryFn: () => apiKeyService.getAPIKeyUsage(keyId, period),
    enabled: open && !!keyId,
  })

  const isLoading = keyLoading || usageLoading

  // Mock data for demonstration - in real implementation, this would come from the API
  const mockUsageData = {
    summary: {
      total_requests: 15420,
      successful_requests: 14890,
      failed_requests: 530,
      avg_response_time: 245,
      peak_requests_per_hour: 1250,
      data_transferred: '2.4 GB',
    },
    timeline: Array.from({ length: 7 }, (_, i) => ({
      date: format(subDays(new Date(), 6 - i), 'MMM dd'),
      requests: Math.floor(Math.random() * 3000) + 1000,
      errors: Math.floor(Math.random() * 100) + 10,
      avg_response_time: Math.floor(Math.random() * 100) + 150,
    })),
    top_endpoints: [
      { endpoint: '/api/v1/users', requests: 5420, avg_response_time: 180 },
      { endpoint: '/api/v1/orders', requests: 3210, avg_response_time: 320 },
      { endpoint: '/api/v1/products', requests: 2890, avg_response_time: 150 },
      { endpoint: '/api/v1/analytics', requests: 1900, avg_response_time: 450 },
    ],
    error_breakdown: [
      { status: 400, count: 245, percentage: 46.2 },
      { status: 401, count: 156, percentage: 29.4 },
      { status: 404, count: 89, percentage: 16.8 },
      { status: 500, count: 40, percentage: 7.6 },
    ],
  }

  const chartData = {
    labels: mockUsageData.timeline.map(item => item.date),
    datasets: [
      {
        label: 'Requests',
        data: mockUsageData.timeline.map(item => item.requests),
        borderColor: 'rgb(75, 192, 192)',
        backgroundColor: 'rgba(75, 192, 192, 0.2)',
        yAxisID: 'y',
      },
      {
        label: 'Errors',
        data: mockUsageData.timeline.map(item => item.errors),
        borderColor: 'rgb(255, 99, 132)',
        backgroundColor: 'rgba(255, 99, 132, 0.2)',
        yAxisID: 'y1',
      },
    ],
  }

  const chartOptions = {
    responsive: true,
    interaction: {
      mode: 'index' as const,
      intersect: false,
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: 'Date',
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: true,
          text: 'Requests',
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: true,
          text: 'Errors',
        },
        grid: {
          drawOnChartArea: false,
        },
      },
    },
  }

  if (isLoading) {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
        <DialogContent>
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress />
          </Box>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="h6">Usage Analytics</Typography>
            <Typography variant="subtitle2" color="text.secondary">
              {apiKey?.name} • {apiKey?.key_hash.substring(0, 8)}...
            </Typography>
          </Box>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Period</InputLabel>
            <Select
              value={period}
              label="Period"
              onChange={(e) => setPeriod(e.target.value)}
            >
              <MenuItem value="1d">Last 24 hours</MenuItem>
              <MenuItem value="7d">Last 7 days</MenuItem>
              <MenuItem value="30d">Last 30 days</MenuItem>
              <MenuItem value="90d">Last 90 days</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </DialogTitle>
      
      <DialogContent>
        {/* Summary Cards */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUpIcon color="primary" />
                  <Box>
                    <Typography variant="h6">
                      {mockUsageData.summary.total_requests.toLocaleString()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Total Requests
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SuccessIcon color="success" />
                  <Box>
                    <Typography variant="h6">
                      {((mockUsageData.summary.successful_requests / mockUsageData.summary.total_requests) * 100).toFixed(1)}%
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Success Rate
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SpeedIcon color="info" />
                  <Box>
                    <Typography variant="h6">
                      {mockUsageData.summary.avg_response_time}ms
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Avg Response Time
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TimelineIcon color="warning" />
                  <Box>
                    <Typography variant="h6">
                      {mockUsageData.summary.peak_requests_per_hour.toLocaleString()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Peak Requests/Hour
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Usage Timeline Chart */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Usage Timeline
            </Typography>
            <Box sx={{ height: 300 }}>
              <Line data={chartData} options={chartOptions} />
            </Box>
          </CardContent>
        </Card>

        <Grid container spacing={2}>
          {/* Top Endpoints */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Top Endpoints
                </Typography>
                <List dense>
                  {mockUsageData.top_endpoints.map((endpoint, index) => (
                    <ListItem key={index}>
                      <ListItemText
                        primary={endpoint.endpoint}
                        secondary={
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                            <Typography variant="caption">
                              {endpoint.requests.toLocaleString()} requests
                            </Typography>
                            <Typography variant="caption">
                              {endpoint.avg_response_time}ms avg
                            </Typography>
                          </Box>
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          </Grid>

          {/* Error Breakdown */}
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Error Breakdown
                </Typography>
                <List dense>
                  {mockUsageData.error_breakdown.map((error, index) => (
                    <ListItem key={index}>
                      <ListItemIcon>
                        <ErrorIcon color="error" fontSize="small" />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="body2">
                              HTTP {error.status}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Typography variant="body2">
                                {error.count}
                              </Typography>
                              <Chip
                                label={`${error.percentage}%`}
                                size="small"
                                color="error"
                                variant="outlined"
                              />
                            </Box>
                          </Box>
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </DialogContent>
      
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}

export default APIKeyUsageDialog