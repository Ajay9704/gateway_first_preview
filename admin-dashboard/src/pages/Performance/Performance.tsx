import React, { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Tabs,
  Tab,
  Alert,
  LinearProgress,
  Paper,
} from '@mui/material'
import {
  Speed as SpeedIcon,
  Memory as MemoryIcon,
  Storage as StorageIcon,
  NetworkCheck as NetworkIcon,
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

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

interface PerformanceData {
  system_metrics: {
    cpu_usage: number
    memory_usage: number
    disk_usage: number
    network_io: number
  }
  response_times: Array<{
    timestamp: string
    avg_response_time: number
    p95_response_time: number
    p99_response_time: number
  }>
  throughput_data: Array<{
    timestamp: string
    requests_per_second: number
    successful_requests: number
    failed_requests: number
  }>
  cache_metrics: {
    hit_rate: number
    miss_rate: number
    eviction_rate: number
    memory_usage: number
  }
}

const Performance: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0)

  const { data: performanceData, isLoading, error } = useQuery({
    queryKey: ['performance-data'],
    queryFn: async (): Promise<PerformanceData> => {
      // Mock data for now
      const now = new Date()
      const responseTimeData = Array.from({ length: 24 }, (_, i) => ({
        timestamp: new Date(now.getTime() - (23 - i) * 60 * 60 * 1000).toISOString(),
        avg_response_time: Math.random() * 200 + 50,
        p95_response_time: Math.random() * 400 + 200,
        p99_response_time: Math.random() * 800 + 400,
      }))

      const throughputData = Array.from({ length: 24 }, (_, i) => ({
        timestamp: new Date(now.getTime() - (23 - i) * 60 * 60 * 1000).toISOString(),
        requests_per_second: Math.random() * 1000 + 100,
        successful_requests: Math.random() * 950 + 50,
        failed_requests: Math.random() * 50,
      }))

      return {
        system_metrics: {
          cpu_usage: 45.2,
          memory_usage: 67.8,
          disk_usage: 23.4,
          network_io: 156.7,
        },
        response_times: responseTimeData,
        throughput_data: throughputData,
        cache_metrics: {
          hit_rate: 89.5,
          miss_rate: 10.5,
          eviction_rate: 2.1,
          memory_usage: 78.3,
        },
      }
    },
    refetchInterval: 30000,
  })

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load performance data. Please try again.
      </Alert>
    )
  }

  if (isLoading) {
    return <LinearProgress />
  }

  const responseTimeChartData = {
    labels: performanceData?.response_times.map(d => 
      new Date(d.timestamp).toLocaleTimeString()
    ) || [],
    datasets: [
      {
        label: 'Average Response Time',
        data: performanceData?.response_times.map(d => d.avg_response_time) || [],
        borderColor: 'rgb(75, 192, 192)',
        backgroundColor: 'rgba(75, 192, 192, 0.2)',
        tension: 0.1,
      },
      {
        label: 'P95 Response Time',
        data: performanceData?.response_times.map(d => d.p95_response_time) || [],
        borderColor: 'rgb(255, 159, 64)',
        backgroundColor: 'rgba(255, 159, 64, 0.2)',
        tension: 0.1,
      },
      {
        label: 'P99 Response Time',
        data: performanceData?.response_times.map(d => d.p99_response_time) || [],
        borderColor: 'rgb(255, 99, 132)',
        backgroundColor: 'rgba(255, 99, 132, 0.2)',
        tension: 0.1,
      },
    ],
  }

  const throughputChartData = {
    labels: performanceData?.throughput_data.map(d => 
      new Date(d.timestamp).toLocaleTimeString()
    ) || [],
    datasets: [
      {
        label: 'Requests per Second',
        data: performanceData?.throughput_data.map(d => d.requests_per_second) || [],
        borderColor: 'rgb(54, 162, 235)',
        backgroundColor: 'rgba(54, 162, 235, 0.2)',
        tension: 0.1,
      },
    ],
  }

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top' as const,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  }

  const tabContent = [
    // System Metrics Tab
    <Box key="system">
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <SpeedIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">CPU Usage</Typography>
              </Box>
              <Typography variant="h4" color="primary.main">
                {performanceData?.system_metrics.cpu_usage.toFixed(1)}%
              </Typography>
              <LinearProgress
                variant="determinate"
                value={performanceData?.system_metrics.cpu_usage || 0}
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <MemoryIcon color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Memory Usage</Typography>
              </Box>
              <Typography variant="h4" color="warning.main">
                {performanceData?.system_metrics.memory_usage.toFixed(1)}%
              </Typography>
              <LinearProgress
                variant="determinate"
                value={performanceData?.system_metrics.memory_usage || 0}
                color="warning"
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <StorageIcon color="info" sx={{ mr: 1 }} />
                <Typography variant="h6">Disk Usage</Typography>
              </Box>
              <Typography variant="h4" color="info.main">
                {performanceData?.system_metrics.disk_usage.toFixed(1)}%
              </Typography>
              <LinearProgress
                variant="determinate"
                value={performanceData?.system_metrics.disk_usage || 0}
                color="info"
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <NetworkIcon color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Network I/O</Typography>
              </Box>
              <Typography variant="h4" color="success.main">
                {performanceData?.system_metrics.network_io.toFixed(1)} MB/s
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Combined in/out
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cache Performance
              </Typography>
              <Box sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Hit Rate</Typography>
                  <Typography variant="body2" color="success.main">
                    {performanceData?.cache_metrics.hit_rate.toFixed(1)}%
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Miss Rate</Typography>
                  <Typography variant="body2" color="warning.main">
                    {performanceData?.cache_metrics.miss_rate.toFixed(1)}%
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Eviction Rate</Typography>
                  <Typography variant="body2" color="error.main">
                    {performanceData?.cache_metrics.eviction_rate.toFixed(1)}%
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">Memory Usage</Typography>
                  <Typography variant="body2">
                    {performanceData?.cache_metrics.memory_usage.toFixed(1)}%
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>,

    // Response Times Tab
    <Box key="response-times">
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Response Time Trends (Last 24 Hours)
          </Typography>
          <Box sx={{ height: 400 }}>
            <Line data={responseTimeChartData} options={chartOptions} />
          </Box>
        </CardContent>
      </Card>
    </Box>,

    // Throughput Tab
    <Box key="throughput">
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Request Throughput (Last 24 Hours)
          </Typography>
          <Box sx={{ height: 400 }}>
            <Line data={throughputChartData} options={chartOptions} />
          </Box>
        </CardContent>
      </Card>
    </Box>,
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <SpeedIcon sx={{ mr: 2, fontSize: 32 }} />
        <Typography variant="h4">Performance Dashboard</Typography>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="System Metrics" />
          <Tab label="Response Times" />
          <Tab label="Throughput" />
        </Tabs>
      </Paper>

      <Box sx={{ mt: 3 }}>
        {tabContent[activeTab]}
      </Box>
    </Box>
  )
}

export default Performance