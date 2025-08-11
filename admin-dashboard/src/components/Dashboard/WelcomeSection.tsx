import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Avatar,
  Stack,
  Chip,
  Divider,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  RocketLaunch,
  Key,
  Code,
  Analytics,
  Security,
  Close,
  ExpandMore,
  ExpandLess,
  CheckCircle,
  PlayArrow,
  Launch,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

interface QuickStartStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  action: string;
  path: string;
  external?: boolean;
  completed?: boolean;
}

const quickStartSteps: QuickStartStep[] = [
  {
    id: 'create-api-key',
    title: 'Create Your First API Key',
    description: 'Generate an API key to start making authenticated requests to your gateway',
    icon: <Key />,
    action: 'Create API Key',
    path: '/api-keys',
    completed: false
  },
  {
    id: 'explore-developer-portal',
    title: 'Explore Developer Portal',
    description: 'Check out the interactive API documentation and testing console',
    icon: <Code />,
    action: 'Open Portal',
    path: 'http://localhost:3001',
    external: true,
    completed: false
  },
  {
    id: 'view-analytics',
    title: 'Monitor API Usage',
    description: 'View real-time analytics and performance metrics for your APIs',
    icon: <Analytics />,
    action: 'View Analytics',
    path: '/analytics',
    completed: false
  },
  {
    id: 'configure-security',
    title: 'Configure Security',
    description: 'Set up rate limiting, IP filtering, and other security policies',
    icon: <Security />,
    action: 'Security Settings',
    path: '/security',
    completed: false
  }
];

interface WelcomeSectionProps {
  onDismiss?: () => void;
}

export const WelcomeSection: React.FC<WelcomeSectionProps> = ({ onDismiss }) => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  const handleStepAction = (step: QuickStartStep) => {
    if (step.external) {
      window.open(step.path, '_blank');
    } else {
      navigate(step.path);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  if (dismissed) {
    return null;
  }

  return (
    <Card 
      sx={{ 
        mb: 4,
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        position: 'relative'
      }}
    >
      <CardContent sx={{ p: 4 }}>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={3}>
          <Box display="flex" alignItems="center" gap={2}>
            <Avatar
              sx={{
                bgcolor: 'rgba(255,255,255,0.2)',
                color: 'white',
                width: 56,
                height: 56,
              }}
            >
              <RocketLaunch fontSize="large" />
            </Avatar>
            <Box>
              <Typography variant="h4" fontWeight="bold" mb={1}>
                Welcome to API Gateway Platform
              </Typography>
              <Typography variant="h6" sx={{ opacity: 0.9 }}>
                Get started with your professional API management platform
              </Typography>
            </Box>
          </Box>
          <Box display="flex" alignItems="center" gap={1}>
            <IconButton
              onClick={() => setExpanded(!expanded)}
              sx={{ color: 'white' }}
            >
              {expanded ? <ExpandLess /> : <ExpandMore />}
            </IconButton>
            <IconButton
              onClick={handleDismiss}
              sx={{ color: 'white' }}
            >
              <Close />
            </IconButton>
          </Box>
        </Box>

        <Typography variant="body1" sx={{ opacity: 0.9, mb: 3, maxWidth: '80%' }}>
          Your gateway is ready! Follow these quick steps to get the most out of your API management platform.
          Each feature is designed to provide enterprise-grade capabilities with developer-friendly interfaces.
        </Typography>

        <Collapse in={expanded}>
          <Box>
            <Divider sx={{ my: 3, borderColor: 'rgba(255,255,255,0.2)' }} />
            
            <Typography variant="h6" fontWeight="bold" mb={3}>
              Quick Start Guide
            </Typography>

            <Grid container spacing={3}>
              {quickStartSteps.map((step, index) => (
                <Grid item xs={12} sm={6} md={3} key={step.id}>
                  <Card
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.1)',
                      backdropFilter: 'blur(10px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      color: 'white',
                      height: '100%',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        bgcolor: 'rgba(255,255,255,0.15)',
                        transform: 'translateY(-2px)',
                      }
                    }}
                  >
                    <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                      <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                        <Avatar
                          sx={{
                            bgcolor: 'rgba(255,255,255,0.2)',
                            color: 'white',
                            width: 48,
                            height: 48,
                          }}
                        >
                          {step.icon}
                        </Avatar>
                        <Box display="flex" alignItems="center" gap={1}>
                          <Typography variant="caption" sx={{ opacity: 0.8 }}>
                            Step {index + 1}
                          </Typography>
                          {step.completed && <CheckCircle fontSize="small" />}
                        </Box>
                      </Box>
                      
                      <Typography variant="h6" fontWeight="bold" mb={1}>
                        {step.title}
                      </Typography>
                      
                      <Typography variant="body2" sx={{ opacity: 0.9, mb: 3, flexGrow: 1 }}>
                        {step.description}
                      </Typography>
                      
                      <Button
                        variant="contained"
                        startIcon={step.external ? <Launch /> : <PlayArrow />}
                        onClick={() => handleStepAction(step)}
                        sx={{
                          bgcolor: 'rgba(255,255,255,0.2)',
                          color: 'white',
                          '&:hover': {
                            bgcolor: 'rgba(255,255,255,0.3)',
                          },
                          borderRadius: 2,
                          textTransform: 'none',
                          fontWeight: 600
                        }}
                        fullWidth
                      >
                        {step.action}
                      </Button>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>

            <Box mt={4} display="flex" alignItems="center" justifyContent="center" gap={2}>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                Need help getting started?
              </Typography>
              <Button
                variant="outlined"
                onClick={() => navigate('/documentation')}
                sx={{
                  borderColor: 'rgba(255,255,255,0.5)',
                  color: 'white',
                  '&:hover': {
                    borderColor: 'white',
                    bgcolor: 'rgba(255,255,255,0.1)',
                  },
                  borderRadius: 2,
                  textTransform: 'none'
                }}
              >
                View Documentation
              </Button>
            </Box>
          </Box>
        </Collapse>
      </CardContent>
    </Card>
  );
};