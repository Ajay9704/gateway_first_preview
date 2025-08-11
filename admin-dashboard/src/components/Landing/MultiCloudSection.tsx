import React from 'react';
import { Box, Typography, Container, Card, CardContent, Chip } from '@mui/material';
import { styled } from '@mui/material/styles';
import CloudIcon from '@mui/icons-material/Cloud';
import StorageIcon from '@mui/icons-material/Storage';
import SpeedIcon from '@mui/icons-material/Speed';
import SecurityIcon from '@mui/icons-material/Security';

const MultiCloudSection = styled(Box)(({ theme }) => ({
  py: 8,
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  color: 'white',
}));

const FeatureCard = styled(Card)(({ theme }) => ({
  height: '100%',
  backgroundColor: 'rgba(255, 255, 255, 0.1)',
  backdropFilter: 'blur(10px)',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  color: 'white',
  transition: 'all 0.3s ease',
  '&:hover': {
    transform: 'translateY(-8px)',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
}));

const IconWrapper = styled(Box)(({ theme }) => ({
  width: 60,
  height: 60,
  borderRadius: '12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: theme.spacing(2),
  backgroundColor: 'rgba(255, 255, 255, 0.2)',
  color: 'white',
}));

const MultiCloud: React.FC = () => {
  const managedFeatures = [
    {
      icon: <CloudIcon fontSize="large" />,
      title: 'Deploy to 300 data centers worldwide',
      description: 'Global edge deployment for ultra-low latency',
    },
    {
      icon: <SecurityIcon fontSize="large" />,
      title: 'Hybrid connectivity options',
      description: 'Connect to your existing infrastructure seamlessly',
    },
    {
      icon: <SpeedIcon fontSize="large" />,
      title: 'Unlimited environments',
      description: 'Dev, staging, prod - as many as you need',
    },
    {
      icon: <StorageIcon fontSize="large" />,
      title: 'Infinite scale',
      description: 'Auto-scaling to handle any traffic volume',
    },
  ];

  const selfHostedFeatures = [
    {
      icon: <CloudIcon fontSize="large" />,
      title: 'Run in AWS, Azure, on-prem, anywhere',
      description: 'Complete control over your deployment',
    },
    {
      icon: <SecurityIcon fontSize="large" />,
      title: 'Kubernetes or VMs',
      description: 'Deploy however you prefer',
    },
    {
      icon: <SpeedIcon fontSize="large" />,
      title: 'Symmetrical developer experience',
      description: 'Same great DX whether managed or self-hosted',
    },
    {
      icon: <StorageIcon fontSize="large" />,
      title: 'Infinite scale',
      description: 'Scale to your infrastructure limits',
    },
  ];

  return (
    <MultiCloudSection>
      <Container maxWidth="lg">
        <Typography
          variant="h3"
          component="h2"
          sx={{
            textAlign: 'center',
            mb: 2,
            fontWeight: 700,
          }}
        >
          Your place or ours? Always multi-cloud.
        </Typography>

        <Typography
          variant="h6"
          sx={{
            textAlign: 'center',
            mb: 6,
            opacity: 0.9,
            maxWidth: '600px',
            mx: 'auto',
          }}
        >
          Choose between our fully managed edge gateway or self-hosted deployment
        </Typography>

        <Box sx={{ 
          display: 'grid', 
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, 
          gap: 6 
        }}>
          <Box>
            <Box sx={{ mb: 4 }}>
              <Chip
                label="Fully Managed"
                sx={{
                  bgcolor: 'rgba(255, 255, 255, 0.2)',
                  color: 'white',
                  fontWeight: 600,
                  mb: 2,
                }}
              />
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 700,
                  mb: 2,
                }}
              >
                Edge Gateway
              </Typography>
              <Typography
                variant="body1"
                sx={{
                  opacity: 0.9,
                  mb: 4,
                }}
              >
                Zero ops required. We handle everything so you can focus on your APIs.
              </Typography>
            </Box>

            <Box sx={{ 
              display: 'grid', 
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, 
              gap: 3 
            }}>
              {managedFeatures.map((feature, index) => (
                <Box key={index}>
                  <FeatureCard>
                    <CardContent sx={{ p: 3 }}>
                      <IconWrapper>
                        {feature.icon}
                      </IconWrapper>
                      <Typography
                        variant="h6"
                        sx={{
                          fontWeight: 600,
                          mb: 1,
                        }}
                      >
                        {feature.title}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          opacity: 0.8,
                        }}
                      >
                        {feature.description}
                      </Typography>
                    </CardContent>
                  </FeatureCard>
                </Box>
              ))}
            </Box>
          </Box>

          <Box>
            <Box sx={{ mb: 4 }}>
              <Chip
                label="Self-Hosted"
                sx={{
                  bgcolor: 'rgba(255, 255, 255, 0.2)',
                  color: 'white',
                  fontWeight: 600,
                  mb: 2,
                }}
              />
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 700,
                  mb: 2,
                }}
              >
                Same Great Experience
              </Typography>
              <Typography
                variant="body1"
                sx={{
                  opacity: 0.9,
                  mb: 4,
                }}
              >
                Deploy in your own infrastructure with the same developer experience.
              </Typography>
            </Box>

            <Box sx={{ 
              display: 'grid', 
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, 
              gap: 3 
            }}>
              {selfHostedFeatures.map((feature, index) => (
                <Box key={index}>
                  <FeatureCard>
                    <CardContent sx={{ p: 3 }}>
                      <IconWrapper>
                        {feature.icon}
                      </IconWrapper>
                      <Typography
                        variant="h6"
                        sx={{
                          fontWeight: 600,
                          mb: 1,
                        }}
                      >
                        {feature.title}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          opacity: 0.8,
                        }}
                      >
                        {feature.description}
                      </Typography>
                    </CardContent>
                  </FeatureCard>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      </Container>
    </MultiCloudSection>
  );
};

export default MultiCloud;