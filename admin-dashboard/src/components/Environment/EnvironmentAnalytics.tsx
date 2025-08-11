import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Paper,
  Alert
} from '@mui/material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';
import { Environment, EnvironmentAnalytics as AnalyticsData } from '../../types/environment';
import { environmentService } from '../../services/environmentService';
import DateRangeSelector from '../common/DateRangeSelector';

interface EnvironmentAnalyticsProps {
  environments: Environment[];
}

const EnvironmentAnalytics: React.FC<EnvironmentAnalyticsProps> = ({ environments }) => {
  const [selectedEnvironment, setSelectedEnvironment] = useState<number | ''>('');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    endDate: new Date()
  });

  useEffect(() => {
    if (selectedEnvironment) {
      loadAnalytics();
    }
  }, [selectedEnvironment, dateRange]);

  const loadAnalytics = async () => {
    if (!selectedEnvironment) return;

    try {
      setLoading(true);
      setError(null);
      
      const data = await environmentService.getEnvironmentAnalytics(Number(selectedEnvironment), {
        start_date: dateRange.startDate.toISOString(),
        end_date: dateRange.endDate.toISOString()
      });
      
      setAnalyticsData(data.analytics);
    } catch (err) {
      setError('Failed to load analytics data');
      console.error('Error loading analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatChartData = () => {
    return analyticsData.map(item => ({
      date: new Date(item.date).toLocaleDateString(),
      hour: item.hour,
      datetime: `${new Date(item.date).toLocaleDateString()} ${item.hour}:00`,
      requests: item.total_requests,
      successful: item.successful_requests,
      failed: item.failed_requests,
      avgResponseTime: parseFloat(item.avg_response_time),
      dataTransferred: item.total_data_transferred / (1024 * 1024), // Convert to MB
      uniqueKeys: item.unique_api_keys
    }));
  };

  const chartData = formatChartData();

  const totalRequests = analyticsData.reduce((sum, item) => sum + item.total_requests, 0);
  const totalSuccessful = analyticsData.reduce((sum, item) => sum + item.successful_requests, 0);
  const totalFailed = analyticsData.reduce((sum, item) => sum + item.failed_requests, 0);
  const avgResponseTime = analyticsData.length > 0 
    ? analyticsData.reduce((sum, item) => sum + parseFloat(item.avg_response_time), 0) / analyticsData.length
    : 0;

  const getEnvironmentColor = (slug: string) => {
    switch (slug) {
      case 'development':
        return '#2196f3';
      case 'staging':
        return '#ff9800';
      case 'production':
        return '#f44336';
      default:
        return '#9e9e9e';
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Environment Analytics</Typography>
        <Box display="flex" gap={2} alignItems="center">
          <DateRangeSelector
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            onDateRangeChange={(start, end) => setDateRange({ startDate: start, endDate: end })}
          />
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Environment</InputLabel>
            <Select
              value={selectedEnvironment}
              label="Environment"
              onChange={(e) => setSelectedEnvironment(e.target.value as number)}
            >
              {environments.map((env) => (
                <MenuItem key={env.id} value={env.id}>
                  {env.name} ({env.slug})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!selectedEnvironment ? (
        <Alert severity="info">
          Please select an environment to view analytics data.
        </Alert>
      ) : (
        <>
          {/* Summary Cards */}
          <Grid container spacing={3} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" color="primary">
                  {totalRequests.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Requests
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" color="success.main">
                  {totalSuccessful.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Successful Requests
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" color="error.main">
                  {totalFailed.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Failed Requests
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" color="info.main">
                  {avgResponseTime.toFixed(2)}ms
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Avg Response Time
                </Typography>
              </Paper>
            </Grid>
          </Grid>

          {/* Charts */}
          <Grid container spacing={3}>
            <Grid item xs={12} lg={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Request Volume Over Time
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datetime" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="requests" 
                        stroke="#2196f3" 
                        name="Total Requests"
                      />
                      <Line 
                        type="monotone" 
                        dataKey="successful" 
                        stroke="#4caf50" 
                        name="Successful"
                      />
                      <Line 
                        type="monotone" 
                        dataKey="failed" 
                        stroke="#f44336" 
                        name="Failed"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} lg={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Response Time Trends
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datetime" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="avgResponseTime" 
                        stroke="#ff9800" 
                        name="Avg Response Time (ms)"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} lg={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Data Transfer (MB)
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datetime" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar 
                        dataKey="dataTransferred" 
                        fill="#9c27b0" 
                        name="Data Transferred (MB)"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} lg={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Unique API Keys
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datetime" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar 
                        dataKey="uniqueKeys" 
                        fill="#607d8b" 
                        name="Unique API Keys"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

export default EnvironmentAnalytics;