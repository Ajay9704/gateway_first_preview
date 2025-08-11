import React from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Chip,
  LinearProgress,
  Stack,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Avatar,
} from '@mui/material';
import {
  CheckCircle,
  Warning,
  Error,
  Storage,
  Memory,
  Speed,
  NetworkCheck,
  Security,
  Cloud,
  Api,
  Database,
} from '@mui/icons-material';

interface SystemMetric {
  name: string;
  value: number;
  unit: string;
  status: 'healthy' | 'warning' | 'critical';
  icon: React.ReactNode;
  description: string;
}

interface ServiceStatus {
  name: string;
  status: 'online' | 'degraded' | 'offline';
  uptime: string;
  responseTime: number;
  icon: React.ReactNode;
  description: string;
}

const systemMetrics: SystemMetric[] = [
  {
    name: 'CPU Usage',
    value: 45.2,
    unit: '%',
    status: 'healthy',
    icon: <Speed />,
    description: 'Current CPU utilization across all cores'
  },
  {
    name: 'Memory Usage',
    value: 67.8,
    unit: '%',
    status: 'warning',
    icon: <Memory />,
    description: 'RAM usage including cache and buffers'
  },
  {
    name: 'Disk Usage',
    value: 34.5,
    unit: '%',
    status: 'healthy',
    icon: <Storage />,
    description: 'Primary storage utilization'
  },
  {
    name: 'Network I/O',
    value: 23.1,
    unit: 'MB/s',
    status: 'healthy',
    icon: <NetworkCheck />,
    description: 'Combined inbound and outbound traffic'
  }
];

const services: ServiceStatus[] = [
  {
    name: 'API Gateway',
    status: 'online',
    uptime: '99.9%',
    responseTime: 145,
    icon: <Api />,
    description: 'Core gateway service handling all API requests'
  },
  {
    name: 'PostgreSQL Database',
    status: 'online',
    uptime: '99.8%',
    responseTime: 12,
    icon: <Database />,
    description: 'Primary database for configuration and analytics'
  },
  {
    name: 'Redis Cache',
    status: 'online',
    uptime: '99.9%',
    responseTime: 2,
    icon: <Memory />,
    description: 'In-memory cache for rate limiting and sessions'
  },
  {
    name: 'Admin Dashboard',
    status: 'online',
    uptime: '99.7%',
    responseTime: 89,
    icon: <Cloud />,
    description: 'Web-based administration interface'
  },
  {
    name: 'Developer Portal',
    status: 'online',
    uptime: '99.6%',
    responseTime: 156,
    icon: <Cloud />,
    description: 'Self-service developer documentation portal'
  },
  {
    name: 'Webhook Service',
    status: 'online',
    uptime: '99.5%',
    responseTime: 234,
    icon: <NetworkCheck />,
    description: 'Event notification and webhook delivery system'
  }
];

const getStatusColor = (status: string) => {
  switch (status) {
    case 'healthy':
    case 'online':
      return 'success';
    case 'warning':
    case 'degraded':
      return 'warning';
    case 'critical':
    case 'offline':
      return 'error';
    default:
      return 'default';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'healthy':
    case 'online':
      return <CheckCircle color="success" />;
    case 'warning':
    case 'degraded':
      return <Warning color="warning" />;
    case 'critical':
    case 'offline':
      return <Error color="error" />;
    default:
      return <CheckCircle />;
  }
};

const getMetricColor = (value: number, status: string) => {
  switch (status) {
    case 'healthy':
      return 'success';
    case 'warning':
      return 'warning';
    case 'critical':
      return 'error';
    default:
      return 'primary';
  }
};

export const SystemStatus: React.FC = () => {
  const overallHealth = services.every(s => s.status === 'online') ? 'healthy' : 
                       services.some(s => s.status === 'offline') ? 'critical' : 'warning';

  return (
    <Box>
      {/* Overall System Health */}
      <Card sx={{ mb: 4 }}>
        <CardContent sx={{ p: 4 }}>
          <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
            <Box>
              <Typography variant="h5" fontWeight="bold" mb={1}>
                System Health Overview
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Real-time monitoring of all system components
              </Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={2}>
              {getStatusIcon(overallHealth)}
              <Chip
                label={`System ${overallHealth}`}
                color={getStatusColor(overallHealth) as any}
                variant="filled"
                sx={{ fontWeight: 'bold', textTransform: 'capitalize' }}
              />
            </Box>
          </Box>
          
          <Typography variant="body2" color="text.secondary">
            Last updated: {new Date().toLocaleString()}
          </Typography>
        </CardContent>
      </Card>

      <Grid container spacing={3}>
        {/* System Metrics */}
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" fontWeight="bold" mb={3}>
                System Metrics
              </Typography>
              
              <Stack spacing={3}>
                {systemMetrics.map((metric, index) => (
                  <Box key={index}>
                    <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                      <Box display="flex" alignItems="center" gap={2}>
                        <Avatar
                          sx={{
                            bgcolor: `${getStatusColor(metric.status) === 'success' ? '#2e7d32' : 
                                     getStatusColor(metric.status) === 'warning' ? '#ed6c02' : '#d32f2f'}15`,
                            color: getStatusColor(metric.status) === 'success' ? '#2e7d32' : 
                                   getStatusColor(metric.status) === 'warning' ? '#ed6c02' : '#d32f2f',
                            width: 40,
                            height: 40,
                          }}
                        >
                          {metric.icon}
                        </Avatar>
                        <Box>
                          <Typography variant="body1" fontWeight="medium">
                            {metric.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {metric.description}
                          </Typography>
                        </Box>
                      </Box>
                      <Box textAlign="right">
                        <Typography variant="h6" fontWeight="bold">
                          {metric.value}{metric.unit}
                        </Typography>
                        <Chip
                          label={metric.status}
                          size="small"
                          color={getStatusColor(metric.status) as any}
                          variant="outlined"
                        />
                      </Box>
                    </Box>
                    
                    {metric.unit === '%' && (
                      <LinearProgress
                        variant="determinate"
                        value={metric.value}
                        color={getMetricColor(metric.value, metric.status) as any}
                        sx={{ height: 6, borderRadius: 3 }}
                      />
                    )}
                    
                    {index < systemMetrics.length - 1 && <Divider sx={{ mt: 2 }} />}
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Service Status */}
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" fontWeight="bold" mb={3}>
                Service Status
              </Typography>
              
              <List disablePadding>
                {services.map((service, index) => (
                  <React.Fragment key={index}>
                    <ListItem disablePadding sx={{ py: 1 }}>
                      <ListItemIcon>
                        <Avatar
                          sx={{
                            bgcolor: `${getStatusColor(service.status) === 'success' ? '#2e7d32' : 
                                     getStatusColor(service.status) === 'warning' ? '#ed6c02' : '#d32f2f'}15`,
                            color: getStatusColor(service.status) === 'success' ? '#2e7d32' : 
                                   getStatusColor(service.status) === 'warning' ? '#ed6c02' : '#d32f2f',
                            width: 40,
                            height: 40,
                          }}
                        >
                          {service.icon}
                        </Avatar>
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Box display="flex" alignItems="center" justifyContent="space-between">
                            <Typography variant="body1" fontWeight="medium">
                              {service.name}
                            </Typography>
                            <Box display="flex" alignItems="center" gap={1}>
                              {getStatusIcon(service.status)}
                              <Chip
                                label={service.status}
                                size="small"
                                color={getStatusColor(service.status) as any}
                                variant="filled"
                              />
                            </Box>
                          </Box>
                        }
                        secondary={
                          <Box mt={1}>
                            <Typography variant="caption" color="text.secondary" display="block">
                              {service.description}
                            </Typography>
                            <Box display="flex" gap={3} mt={0.5}>
                              <Typography variant="caption" color="text.secondary">
                                Uptime: {service.uptime}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                Response: {service.responseTime}ms
                              </Typography>
                            </Box>
                          </Box>
                        }
                      />
                    </ListItem>
                    {index < services.length - 1 && <Divider />}
                  </React.Fragment>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};