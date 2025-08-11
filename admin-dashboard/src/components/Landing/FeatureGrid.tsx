import React from 'react';
import { Box, Typography, Container, Card, CardContent, Chip } from '@mui/material';
import { styled } from '@mui/material/styles';
import CodeIcon from '@mui/icons-material/Code';
import DashboardIcon from '@mui/icons-material/Dashboard';
import SpeedIcon from '@mui/icons-material/Speed';
import SecurityIcon from '@mui/icons-material/Security';
import ApiIcon from '@mui/icons-material/Api';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';

const FeatureSection = styled(Box)(({ theme }) => ({
  py: 8,
  backgroundColor: '#f8fafc',
}));

const FeatureCard = styled(Card)(({ theme }) => ({
  height: '100%',
  transition: 'all 0.3s ease',
  border: '1px solid #e2e8f0',
  '&:hover': {
    transform: 'translateY(-8px)',
    boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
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
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  color: 'white',
}));

const features = [
  {
    icon: <CodeIcon fontSize="large" />,
    title: 'Programmable',
    subtitle: 'If you can code it, we can do it.',
    description: 'Empower developers to do what they do best - write code. The most programmable API gateway with unlimited extensibility.',
    badge: 'Developer First',
  },
  {
    icon: <DashboardIcon fontSize="large" />,
    title: 'Dev Portal',
    subtitle: 'A ridiculously user-friendly Developer portal? Yes, please.',
    description: 'Directly tied to your API implementation, always in sync, allowing customers to subscribe, manage keys, and view analytics.',
    badge: 'Always In Sync',
  },
  {
    icon: <SpeedIcon fontSize="large" />,
    title: 'Rate Limit',
    subtitle: 'The best damn rate limiter is no exception.',
    description: 'Add rate limiting in one click and customize with code. Standard, complex, or dynamic rate limiting - if you can code it, we can do it.',
    badge: 'Flexible',
  },
  {
    icon: <SecurityIcon fontSize="large" />,
    title: 'Authentication',
    subtitle: 'We don\'t just "do" authentication. We\'re the best at it.',
    description: 'Industry leading API Key Authentication with Github secret scanning. Basic Auth, JWT, mTLS and secure tunnels.',
    badge: 'Industry Leading',
  },
  {
    icon: <ApiIcon fontSize="large" />,
    title: 'Open API',
    subtitle: 'No more synchronizing your Gateway with your API spec.',
    description: 'We natively use OpenAPI to power our gateway, ensuring your gateway and spec are always in-sync.',
    badge: 'Native Support',
  },
  {
    icon: <AttachMoneyIcon fontSize="large" />,
    title: 'Monetization',
    subtitle: 'Make that API money with our Stripe Integration.',
    description: 'Easily monetize your API with end-to-end service including developer portal with pricing and subscription workflows.',
    badge: 'Revenue Ready',
  },
];

const FeatureGrid: React.FC = () => {
  return (
    <FeatureSection>
      <Container maxWidth="lg">
        <Box sx={{ 
          display: 'grid', 
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1fr 1fr 1fr' }, 
          gap: 4 
        }}>
          {features.map((feature, index) => (
            <Box key={index}>
              <FeatureCard>
                <CardContent sx={{ p: 4 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', mb: 2 }}>
                    <IconWrapper>
                      {feature.icon}
                    </IconWrapper>
                    <Box sx={{ ml: 2, flex: 1 }}>
                      <Chip
                        label={feature.badge}
                        size="small"
                        sx={{
                          bgcolor: 'primary.main',
                          color: 'white',
                          fontSize: '0.75rem',
                          mb: 1,
                        }}
                      />
                    </Box>
                  </Box>
                  
                  <Typography
                    variant="h5"
                    component="h3"
                    sx={{
                      fontWeight: 700,
                      mb: 1,
                      color: 'text.primary',
                    }}
                  >
                    {feature.title}
                  </Typography>
                  
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 600,
                      mb: 2,
                      color: 'primary.main',
                    }}
                  >
                    {feature.subtitle}
                  </Typography>
                  
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'text.secondary',
                      lineHeight: 1.6,
                    }}
                  >
                    {feature.description}
                  </Typography>
                </CardContent>
              </FeatureCard>
            </Box>
          ))}
        </Box>
      </Container>
    </FeatureSection>
  );
};

export default FeatureGrid;