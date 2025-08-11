import React, { useState, useEffect } from 'react'
import {
  Box,
  Typography,
  Grid,
  Tabs,
  Tab,
  Alert,
  Paper,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { subDays } from 'date-fns'
import { analyticsService, MetricsData } from '../../services/analyticsService'
import { websocketService } from '../../services/websocketService'
import RealTimeMetricsChart from './components/RealTimeMetricsChart'
import ResponseTimeChart from './components/ResponseTimeChart'
import DateRangeSelector, { DateRange } from './components/DateRangeSelector'
import TenantAnalytics from './components/TenantAnalytics'
import ReportExporter from './components/ReportExporter'
import MetricsChart from './components/MetricsChart'
import TopEndpointsChart from './components/TopEndpointsChart'
import ErrorAnalysis from './components/ErrorAnalysis'

const Analytics: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0)
  const [dateRange, setDateRange] = useState<DateRange>({
    startDate: subDays(new Date(), 7),
    endDate: new Date(),
    label: 'Last 7 Days',
  })
  const [selectedTenant, setSelectedTenant] = useState<string>('')
  const [isConnected, setIsConnected] = useState(false)

  // Initialize WebSocket connection
  useEffect(() => {
    websocketService.connect().catch(console.error)

    const unsubscribe = websocketService.subscribe('connection_status', (status: { connected: boolean }) => {
      setIsConnected(status.connected)
    })

    return () => {
      unsubscribe()
      websocketService.disconnect()
    }
  }, [])

  const {
    data: dashboardMetrics,
    isLoading: dashboardLoading,
    error: dashboardError,
  } = useQuery({
    queryKey: ['analytics-dashboard', dateRange.label],
    queryFn: () => analyticsService.getDashboardMetrics(dateRange.label.toLowerCase().replace(' ', '')),
    refetchInterval: 60000,
  })

  const {
    data: metricsData,
    isLoading: metricsLoading,
    refetch: refetchMetrics,
  } = useQuery({
    queryKey: ['analytics-metrics', dateRange.startDate, dateRange.endDate],
    queryFn: () => analyticsService.getMetrics(
      dateRange.startDate.toISOString(),
      dateRange.endDate.toISOString(),
      'hour'
    ),
  })

  const {
    data: responseTimeData,
    isLoading: responseTimeLoading,
  } = useQuery({
    queryKey: ['response-time-metrics', dateRange.startDate, dateRange.endDate],
    queryFn: () => analyticsService.getResponseTimeMetrics(
      dateRange.startDate.toISOString(),
      dateRange.endDate.toISOString(),
      'hour'
    ),
  })

  const {
    data: topEndpoints,
    isLoading: endpointsLoading,
  } = useQuery({
    queryKey: ['top-endpoints', dateRange.label],
    queryFn: () => analyticsService.getTopEndpoints(dateRange.label.toLowerCase().replace(' ', ''), 10),
  })

  const {
    data: errorAnalysis,
    isLoading: errorLoading,
  } = useQuery({
    queryKey: ['error-analysis', dateRange.label],
    queryFn: () => analyticsService.getErrorAnalysis(dateRange.label.toLowerCase().replace(' ', '')),
  })

  const handleDateRangeApply = () => {
    refetchMetrics()
  }

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  if (dashboardError) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load analytics data. Please try again.
      </Alert>
    )
  }

  const tabContent = [
    // Overview Tab
    <Grid container spacing={3} key="overview">
      <Grid item xs={12}>
        <RealTimeMetricsChart
          initialData={metricsData || []}
          title="Real-time Metrics"
          height={400}
        />
      </Grid>
      
      <Grid item xs={12} lg={6}>
        <MetricsChart
          data={metricsData || []}
          loading={metricsLoading}
        />
      </Grid>
      
      <Grid item xs={12} lg={6}>
        <TopEndpointsChart
          data={topEndpoints || []}
          loading={endpointsLoading}
        />
      </Grid>
      
      <Grid item xs={12}>
        <ErrorAnalysis
          data={errorAnalysis}
          loading={errorLoading}
        />
      </Grid>
    </Grid>,

    // Response Time Tab
    <Grid container spacing={3} key="response-time">
      <Grid item xs={12}>
        <ResponseTimeChart
          data={responseTimeData || []}
          loading={responseTimeLoading}
          height={500}
        />
      </Grid>
    </Grid>,

    // Tenant Analytics Tab
    <Grid container spacing={3} key="tenant-analytics">
      <Grid item xs={12}>
        <TenantAnalytics
          period={dateRange.label.toLowerCase().replace(' ', '')}
          selectedTenant={selectedTenant}
          onTenantChange={setSelectedTenant}
        />
      </Grid>
    </Grid>,

    // Reports Tab
    <Grid container spacing={3} key="reports">
      <Grid item xs={12} lg={8}>
        <DateRangeSelector
          value={dateRange}
          onChange={setDateRange}
          onApply={handleDateRangeApply}
          loading={metricsLoading}
        />
      </Grid>
      
      <Grid item xs={12} lg={4}>
        <ReportExporter tenantId={selectedTenant} />
      </Grid>
    </Grid>,
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Analytics Dashboard</Typography>
        
        {isConnected && (
          <Alert severity="success" sx={{ py: 0.5 }}>
            Real-time updates active
          </Alert>
        )}
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Overview" />
          <Tab label="Response Times" />
          <Tab label="Tenant Analytics" />
          <Tab label="Reports & Export" />
        </Tabs>
      </Paper>

      <Box sx={{ mt: 3 }}>
        {tabContent[activeTab]}
      </Box>
    </Box>
  )
}

export default Analytics