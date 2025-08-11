import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  Button,
  Chip,
  Alert,
  CircularProgress,
  alpha,
  Avatar,
  Divider,
  Container,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Speed,
  Refresh,
  Analytics,
  Key,
  People,
  Settings,
  Code,
  MonetizationOn,
  Webhook,
  Policy,
  Shield,
  Assessment,
  ArrowForward,
  Launch,
  BarChart,
  Group,
  Widgets,
  MonitorHeart,
  Public,
  DashboardOutlined,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { analyticsService } from '../../services/analyticsService';
import MetricCard from './components/MetricCard';
import { WelcomeSection } from '../../components/Dashboard/WelcomeSection';
import { FeatureOverview } from '../../components/Dashboard/FeatureOverview';
import { SystemStatus } from '../../components/Dashboard/SystemStatus';

interface FeatureCard {
  title: string;
  description: string;
  icon: React.ReactNode;
  path: string;
  color: string;
  status: 'active' | 'beta' | 'new';
  metrics?: string;
  external?: boolean;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [showWelcome, setShowWelcome] = useState(true);

  const {
    data: metrics,
    isLoading,
    error: queryError,
    refetch
  } = useQuery({
    queryKey: ['dashboard-metrics', '24h'],
    queryFn: () => analyticsService.getDashboardMetrics('24h'),
    refetchInterval: 30000,
  });

  const featureCards: FeatureCard[] = [
    {
      title: 'API Keys',
      description: 'Manage API keys, permissions, and access control with fine-grained security',
      icon: <Key />,
      path: '/api-keys',
      color: '#1976d2',
      status: 'active',
      metrics: `${metrics?.active_api_keys || 0} active keys`
    },
    {
      title: 'Analytics',
      description: 'Real-time metrics, charts, and performance insights for your APIs',
      icon: <Analytics />,
      path: '/analytics',
      color: '#2e7d32',
      status: 'active',
      metrics: `${metrics?.total_requests?.toLocaleString() || 0} requests today`
    },
    {
      title: 'Tenants',
      description: 'Multi-tenant management and organization with isolated environments',
      icon: <People />,
      path: '/tenants',
      color: '#ed6c02',
      status: 'active',
      metrics: 'Multi-tenant ready'
    },
    {
      title: 'Developer Portal',
      description: 'Self-service API documentation, testing console, and developer onboarding',
      icon: <Code />,
      path: 'http://localhost:3001',
      color: '#9c27b0',
      status: 'active',
      metrics: 'Interactive docs',
      external: true
    },
    {
      title: 'Billing & Monetization',
      description: 'Usage tracking, subscriptions, and revenue management with Stripe integration',
      icon: <MonetizationOn />,
      path: '/billing',
      color: '#d32f2f',
      status: 'active',
      metrics: 'Stripe integrated'
    },
    {
      title: 'Webhooks',
      description: 'Event notifications and webhook management with delivery tracking',
      icon: <Webhook />,
      path: '/webhooks',
      color: '#7b1fa2',
      status: 'active',
      metrics: 'Real-time events'
    },
    {
      title: 'Policies',
      description: 'Custom policies, business logic, and extensible plugin system',
      icon: <Policy />,
      path: '/policies',
      color: '#388e3c',
      status: 'beta',
      metrics: 'Custom rules'
    },
    {
      title: 'Environments',
      description: 'Multi-environment deployment and management with promotion workflows',
      icon: <Public />,
      path: '/environments',
      color: '#1565c0',
      status: 'active',
      metrics: 'Dev, Staging, Prod'
    },
    {
      title: 'Security',
      description: 'Security policies, audit logs, GDPR compliance, and threat protection',
      icon: <Shield />,
      path: '/security',
      color: '#c62828',
      status: 'active',
      metrics: 'GDPR compliant'
    },
    {
      title: 'Performance',
      description: 'Performance monitoring, optimization insights, and system health',
      icon: <Speed />,
      path: '/performance',
      color: '#f57c00',
      status: 'new',
      metrics: `${metrics?.avg_response_time || 0}ms avg`
    },
    {
      title: 'Documentation',
      description: 'API documentation, integration guides, and OpenAPI specifications',
      icon: <Assessment />,
      path: '/documentation',
      color: '#5e35b1',
      status: 'active',
      metrics: 'OpenAPI 3.0'
    },
    {
      title: 'Users',
      description: 'User management, role-based access control, and team collaboration',
      icon: <Group />,
      path: '/users',
      color: '#00796b',
      status: 'active',
      metrics: 'RBAC enabled'
    }
  ];

  useEffect(() => {
    if (queryError) {
      setError('Failed to load dashboard data. Please try again.');
    } else {
      setError(null);
    }
  }, [queryError]);

  const handleFeatureClick = (path: string, external?: boolean) => {
    if (external || path.startsWith('http')) {
      window.open(path, '_blank');
    } else {
      navigate(path);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'success';
      case 'beta': return 'warning';
      case 'new': return 'info';
      default: return 'default';
    }
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  if (isLoading && !metrics) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress size={60} />
      </Box>
    );
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 0: // Overview
        return (
          <Box>
            {/* Welcome Section */}
            {showWelcome && (
              <WelcomeSection onDismiss={() => setShowWelcome(false)} />
            )}

            {/* Key Metrics Dashboard */}
            {metrics && (
              <Box mb={5}>
                <Typography variant="h5" fontWeight="bold" mb={3} color="text.primary">
                  Key Metrics
                </Typography>
                <Grid container spacing={3}>
                  <Grid xs={12} sm={6} md={3}>
                    <MetricCard
                      title="Total Requests"
                      value={metrics.total_requests?.toLocaleString() || '0'}
                      subtitle="Last 24 hours"
                      color="primary"
                    />
                  </Grid>
                  <Grid xs={12} sm={6} md={3}>
                    <MetricCard
                      title="Avg Response Time"
                      value={`${metrics.avg_response_time || 0}ms`}
                      subtitle="System performance"
                      color="info"
                    />
                  </Grid>
                  <Grid xs={12} sm={6} md={3}>
                    <MetricCard
                      title="Error Rate"
                      value={`${((metrics.error_rate || 0) * 100).toFixed(2)}%`}
                      subtitle="System reliability"
                      color="error"
                    />
                  </Grid>
                  <Grid xs={12} sm={6} md={3}>
                    <MetricCard
                      title="Active API Keys"
                      value={metrics.active_api_keys?.toLocaleString() || '0'}
                      subtitle="Currently active"
                      color="success"
                    />
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Platform Features Grid */}
            <Box mb={5}>
              <Typography variant="h5" fontWeight="bold" mb={3} color="text.primary">
                Platform Features
              </Typography>
              <Grid container spacing={3}>
                {featureCards.map((feature, index) => (
                  <Grid xs={12} sm={6} md={4} lg={3} key={index}>
                    <Card
                      sx={{
                        height: '100%',
                        cursor: 'pointer',
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        borderRadius: 3,
                        border: '1px solid',
                        borderColor: 'divider',
                        background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                        '&:hover': {
                          transform: 'translateY(-8px)',
                          boxShadow: `0 20px 40px ${alpha(feature.color, 0.15)}`,
                          borderColor: feature.color,
                          '& .feature-icon': {
                            transform: 'scale(1.1)',
                            backgroundColor: feature.color,
                            color: 'white',
                          },
                          '& .feature-arrow': {
                            transform: 'translateX(4px)',
                            color: feature.color,
                          }
                        },
                      }}
                      onClick={() => handleFeatureClick(feature.path, feature.external)}
                    >
                      <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                          <Avatar
                            className="feature-icon"
                            sx={{
                              bgcolor: alpha(feature.color, 0.1),
                              color: feature.color,
                              width: 56,
                              height: 56,
                              transition: 'all 0.3s ease',
                            }}
                          >
                            {feature.icon}
                          </Avatar>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Chip
                              label={feature.status}
                              size="small"
                              color={getStatusColor(feature.status) as any}
                              variant="outlined"
                              sx={{ fontWeight: 'bold' }}
                            />
                            {feature.external && <Launch fontSize="small" color="action" />}
                          </Box>
                        </Box>
                        
                        <Typography variant="h6" fontWeight="bold" mb={1.5} color="text.primary">
                          {feature.title}
                        </Typography>
                        
                        <Typography 
                          variant="body2" 
                          color="text.secondary" 
                          mb={2}
                          sx={{ flexGrow: 1, lineHeight: 1.5 }}
                        >
                          {feature.description}
                        </Typography>
                        
                        <Divider sx={{ my: 2 }} />
                        
                        <Box display="flex" alignItems="center" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary" fontWeight="medium">
                            {feature.metrics}
                          </Typography>
                          <ArrowForward 
                            className="feature-arrow"
                            fontSize="small" 
                            color="action"
                            sx={{ transition: 'all 0.3s ease' }}
                          />
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Box>

            {/* Quick Actions Section */}
            <Box>
              <Typography variant="h5" fontWeight="bold" mb={3} color="text.primary">
                Quick Actions
              </Typography>
              <Grid container spacing={3}>
                <Grid xs={12} md={6} lg={3}>
                  <Paper 
                    sx={{ 
                      p: 3, 
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #1976d2 0%, #1565c0 100%)',
                      color: 'white',
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease',
                      '&:hover': { transform: 'translateY(-2px)' }
                    }}
                    onClick={() => navigate('/api-keys')}
                  >
                    <Box display="flex" alignItems="center" mb={2}>
                      <Key sx={{ mr: 2, fontSize: 32 }} />
                      <Typography variant="h6" fontWeight="bold">
                        Create API Key
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ opacity: 0.9 }}>
                      Generate new API keys with custom permissions
                    </Typography>
                  </Paper>
                </Grid>
                
                <Grid xs={12} md={6} lg={3}>
                  <Paper 
                    sx={{ 
                      p: 3, 
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #2e7d32 0%, #388e3c 100%)',
                      color: 'white',
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease',
                      '&:hover': { transform: 'translateY(-2px)' }
                    }}
                    onClick={() => navigate('/analytics')}
                  >
                    <Box display="flex" alignItems="center" mb={2}>
                      <BarChart sx={{ mr: 2, fontSize: 32 }} />
                      <Typography variant="h6" fontWeight="bold">
                        View Analytics
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ opacity: 0.9 }}>
                      Real-time metrics and performance insights
                    </Typography>
                  </Paper>
                </Grid>
                
                <Grid xs={12} md={6} lg={3}>
                  <Paper 
                    sx={{ 
                      p: 3, 
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #9c27b0 0%, #7b1fa2 100%)',
                      color: 'white',
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease',
                      '&:hover': { transform: 'translateY(-2px)' }
                    }}
                    onClick={() => window.open('http://localhost:3001', '_blank')}
                  >
                    <Box display="flex" alignItems="center" mb={2}>
                      <Code sx={{ mr: 2, fontSize: 32 }} />
                      <Typography variant="h6" fontWeight="bold">
                        Developer Portal
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ opacity: 0.9 }}>
                      Interactive API documentation and testing
                    </Typography>
                  </Paper>
                </Grid>
                
                <Grid xs={12} md={6} lg={3}>
                  <Paper 
                    sx={{ 
                      p: 3, 
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #ed6c02 0%, #f57c00 100%)',
                      color: 'white',
                      cursor: 'pointer',
                      transition: 'transform 0.2s ease',
                      '&:hover': { transform: 'translateY(-2px)' }
                    }}
                    onClick={() => navigate('/settings')}
                  >
                    <Box display="flex" alignItems="center" mb={2}>
                      <Settings sx={{ mr: 2, fontSize: 32 }} />
                      <Typography variant="h6" fontWeight="bold">
                        System Settings
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ opacity: 0.9 }}>
                      Configure gateway and security settings
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>
            </Box>
          </Box>
        );
      case 1: // Features
        return <FeatureOverview />;
      case 2: // System Status
        return <SystemStatus />;
      default:
        return null;
    }
  };

  return (
    <Box sx={{ 
      flexGrow: 1, 
      backgroundColor: '#f8fafc', 
      minHeight: '100vh',
      pb: 4
    }}>
      <Container maxWidth="xl" sx={{ pt: 3 }}>
        {/* Header Section */}
        <Box mb={4}>
          <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={3}>
            <Box>
              <Typography 
                variant="h3" 
                component="h1" 
                fontWeight="bold" 
                color="primary"
                sx={{ mb: 1 }}
              >
                API Gateway Platform
              </Typography>
              <Typography variant="h6" color="text.secondary" sx={{ mb: 2 }}>
                Professional API Management & Developer Experience
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 600 }}>
                Comprehensive API lifecycle management with enterprise-grade security, 
                real-time analytics, and developer-friendly tools. Built for scale and performance.
              </Typography>
            </Box>
            <Box display="flex" gap={2} alignItems="center">
              <Chip
                label="System Healthy"
                color="success"
                variant="filled"
                sx={{ fontWeight: 'bold' }}
              />
              <Button
                variant="contained"
                startIcon={<Refresh />}
                onClick={handleRefresh}
                disabled={isLoading}
                sx={{ borderRadius: 2 }}
              >
                Refresh
              </Button>
            </Box>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
              {error}
            </Alert>
          )}
        </Box>

        {/* Navigation Tabs */}
        <Paper sx={{ mb: 4, borderRadius: 3 }}>
          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            variant="fullWidth"
            sx={{ 
              '& .MuiTab-root': {
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '1rem',
                py: 2
              }
            }}
          >
            <Tab 
              icon={<DashboardOutlined />} 
              iconPosition="start" 
              label="Overview" 
            />
            <Tab 
              icon={<Widgets />} 
              iconPosition="start" 
              label="Features" 
            />
            <Tab 
              icon={<MonitorHeart />} 
              iconPosition="start" 
              label="System Status" 
            />
          </Tabs>
        </Paper>

        {/* Tab Content */}
        <Box>
          {renderTabContent()}
        </Box>
      </Container>
    </Box>
  );
};

export default Dashboard;