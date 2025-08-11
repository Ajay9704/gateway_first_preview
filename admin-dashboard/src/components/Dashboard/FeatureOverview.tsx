import React from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Chip,
  Avatar,
  LinearProgress,
  Stack,
  Divider,
} from '@mui/material';
import {
  Key,
  Analytics,
  People,
  Code,
  MonetizationOn,
  Webhook,
  Policy,
  Environment,
  Shield,
  Speed,
  Assessment,
  Group,
  CheckCircle,
  Schedule,
  NewReleases,
} from '@mui/icons-material';

interface Feature {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  status: 'completed' | 'in-progress' | 'planned';
  progress: number;
  color: string;
  category: 'core' | 'management' | 'developer' | 'enterprise';
}

const features: Feature[] = [
  {
    id: 'api-keys',
    name: 'API Key Management',
    description: 'Complete API key lifecycle management with permissions and analytics',
    icon: <Key />,
    status: 'completed',
    progress: 100,
    color: '#1976d2',
    category: 'core'
  },
  {
    id: 'analytics',
    name: 'Real-time Analytics',
    description: 'Comprehensive metrics, charts, and performance monitoring',
    icon: <Analytics />,
    status: 'completed',
    progress: 100,
    color: '#2e7d32',
    category: 'core'
  },
  {
    id: 'tenants',
    name: 'Multi-tenant Management',
    description: 'Isolated tenant environments with custom configurations',
    icon: <People />,
    status: 'completed',
    progress: 100,
    color: '#ed6c02',
    category: 'management'
  },
  {
    id: 'developer-portal',
    name: 'Developer Portal',
    description: 'Self-service API documentation and interactive testing',
    icon: <Code />,
    status: 'completed',
    progress: 100,
    color: '#9c27b0',
    category: 'developer'
  },
  {
    id: 'billing',
    name: 'Billing & Monetization',
    description: 'Usage tracking, subscriptions, and revenue management',
    icon: <MonetizationOn />,
    status: 'completed',
    progress: 100,
    color: '#d32f2f',
    category: 'enterprise'
  },
  {
    id: 'webhooks',
    name: 'Webhook System',
    description: 'Event notifications with delivery tracking and retry logic',
    icon: <Webhook />,
    status: 'completed',
    progress: 100,
    color: '#7b1fa2',
    category: 'core'
  },
  {
    id: 'policies',
    name: 'Custom Policies',
    description: 'Extensible policy engine with custom business logic',
    icon: <Policy />,
    status: 'completed',
    progress: 100,
    color: '#388e3c',
    category: 'enterprise'
  },
  {
    id: 'environments',
    name: 'Multi-Environment Support',
    description: 'Development, staging, and production environment management',
    icon: <Environment />,
    status: 'completed',
    progress: 100,
    color: '#1565c0',
    category: 'management'
  },
  {
    id: 'security',
    name: 'Security & Compliance',
    description: 'Advanced security features with GDPR compliance',
    icon: <Shield />,
    status: 'completed',
    progress: 100,
    color: '#c62828',
    category: 'enterprise'
  },
  {
    id: 'performance',
    name: 'Performance Monitoring',
    description: 'System performance insights and optimization recommendations',
    icon: <Speed />,
    status: 'completed',
    progress: 100,
    color: '#f57c00',
    category: 'core'
  },
  {
    id: 'documentation',
    name: 'API Documentation',
    description: 'OpenAPI-based documentation with interactive examples',
    icon: <Assessment />,
    status: 'completed',
    progress: 100,
    color: '#5e35b1',
    category: 'developer'
  },
  {
    id: 'users',
    name: 'User Management',
    description: 'Role-based access control and team collaboration',
    icon: <Group />,
    status: 'completed',
    progress: 100,
    color: '#00796b',
    category: 'management'
  }
];

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'completed':
      return <CheckCircle color="success" />;
    case 'in-progress':
      return <Schedule color="warning" />;
    case 'planned':
      return <NewReleases color="info" />;
    default:
      return <Schedule />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'in-progress':
      return 'warning';
    case 'planned':
      return 'info';
    default:
      return 'default';
  }
};

const getCategoryLabel = (category: string) => {
  switch (category) {
    case 'core':
      return 'Core Features';
    case 'management':
      return 'Management';
    case 'developer':
      return 'Developer Experience';
    case 'enterprise':
      return 'Enterprise';
    default:
      return 'Other';
  }
};

export const FeatureOverview: React.FC = () => {
  const completedFeatures = features.filter(f => f.status === 'completed').length;
  const totalFeatures = features.length;
  const completionPercentage = (completedFeatures / totalFeatures) * 100;

  const featuresByCategory = features.reduce((acc, feature) => {
    if (!acc[feature.category]) {
      acc[feature.category] = [];
    }
    acc[feature.category].push(feature);
    return acc;
  }, {} as Record<string, Feature[]>);

  return (
    <Box>
      {/* Overall Progress */}
      <Card sx={{ mb: 4, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" fontWeight="bold" mb={2}>
            Platform Development Progress
          </Typography>
          <Box display="flex" alignItems="center" gap={3} mb={3}>
            <Box flex={1}>
              <Typography variant="h3" fontWeight="bold">
                {completedFeatures}/{totalFeatures}
              </Typography>
              <Typography variant="body1" sx={{ opacity: 0.9 }}>
                Features Completed
              </Typography>
            </Box>
            <Box flex={2}>
              <LinearProgress 
                variant="determinate" 
                value={completionPercentage} 
                sx={{ 
                  height: 8, 
                  borderRadius: 4,
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  '& .MuiLinearProgress-bar': {
                    backgroundColor: 'white'
                  }
                }} 
              />
              <Typography variant="body2" sx={{ mt: 1, opacity: 0.9 }}>
                {completionPercentage.toFixed(0)}% Complete
              </Typography>
            </Box>
          </Box>
          <Typography variant="body1" sx={{ opacity: 0.9 }}>
            Professional API Gateway Platform with enterprise-grade features
          </Typography>
        </CardContent>
      </Card>

      {/* Features by Category */}
      {Object.entries(featuresByCategory).map(([category, categoryFeatures]) => (
        <Box key={category} mb={4}>
          <Typography variant="h6" fontWeight="bold" mb={2} color="text.primary">
            {getCategoryLabel(category)}
          </Typography>
          <Grid container spacing={3}>
            {categoryFeatures.map((feature) => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={feature.id}>
                <Card 
                  sx={{ 
                    height: '100%',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: 4
                    }
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                    <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                      <Avatar
                        sx={{
                          bgcolor: `${feature.color}15`,
                          color: feature.color,
                          width: 48,
                          height: 48,
                        }}
                      >
                        {feature.icon}
                      </Avatar>
                      {getStatusIcon(feature.status)}
                    </Box>
                    
                    <Typography variant="h6" fontWeight="bold" mb={1}>
                      {feature.name}
                    </Typography>
                    
                    <Typography variant="body2" color="text.secondary" mb={2}>
                      {feature.description}
                    </Typography>
                    
                    <Divider sx={{ my: 2 }} />
                    
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Chip
                        label={feature.status.replace('-', ' ')}
                        color={getStatusColor(feature.status) as any}
                        size="small"
                        variant="outlined"
                      />
                      <Typography variant="caption" color="text.secondary">
                        {feature.progress}%
                      </Typography>
                    </Stack>
                    
                    {feature.progress < 100 && (
                      <LinearProgress 
                        variant="determinate" 
                        value={feature.progress} 
                        sx={{ mt: 1, height: 4, borderRadius: 2 }}
                      />
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      ))}
    </Box>
  );
};