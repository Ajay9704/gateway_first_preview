import React from 'react';
import {
  Box,
  Typography,
  Container,
  Card,
  CardContent,
  Button,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Chip,
} from '@mui/material';
import { styled } from '@mui/material/styles';
import ApiIcon from '@mui/icons-material/Api';
import SecurityIcon from '@mui/icons-material/Security';
import SpeedIcon from '@mui/icons-material/Speed';
import AnalyticsIcon from '@mui/icons-material/Analytics';

const QuickStartSection = styled(Box)(() => ({
  padding: '32px 0',
  backgroundColor: '#f8fafc',
  minHeight: '100vh',
}));

const StepCard = styled(Card)(() => ({
  height: '100%',
  transition: 'all 0.3s ease',
  '&:hover': {
    transform: 'translateY(-4px)',
    boxShadow: '0 8px 25px rgba(0,0,0,0.1)',
  },
}));

const QuickStart: React.FC = () => {
  const [activeStep, setActiveStep] = React.useState(0);

  const steps = [
    {
      label: 'Configure Your First API',
      description: 'Add your backend service to the gateway',
      action: 'Add API Endpoint',
      icon: <ApiIcon />,
    },
    {
      label: 'Set Up Authentication',
      description: 'Generate API keys and configure access control',
      action: 'Create API Key',
      icon: <SecurityIcon />,
    },
    {
      label: 'Enable Rate Limiting',
      description: 'Protect your APIs with intelligent rate limiting',
      action: 'Configure Limits',
      icon: <SpeedIcon />,
    },
    {
      label: 'Monitor Performance',
      description: 'View real-time analytics and metrics',
      action: 'View Analytics',
      icon: <AnalyticsIcon />,
    },
  ];

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleReset = () => {
    setActiveStep(0);
  };

  return (
    <QuickStartSection>
      <Container maxWidth="lg">
        <Box sx={{ textAlign: 'center', mb: 6 }}>
          <Chip
            label="Welcome to Zuplo"
            sx={{
              bgcolor: 'primary.main',
              color: 'white',
              fontWeight: 600,
              mb: 2,
            }}
          />
          <Typography
            variant="h3"
            component="h1"
            sx={{
              fontWeight: 700,
              mb: 2,
              color: 'text.primary',
            }}
          >
            Get Started in Minutes
          </Typography>
          <Typography
            variant="h6"
            sx={{
              color: 'text.secondary',
              maxWidth: '600px',
              mx: 'auto',
            }}
          >
            Follow these simple steps to set up your API management platform
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4 }}>
          {/* Stepper Section */}
          <Box sx={{ flex: 1, maxWidth: { md: '400px' } }}>
            <Stepper activeStep={activeStep} orientation="vertical">
              {steps.map((step, index) => (
                <Step key={step.label}>
                  <StepLabel
                    optional={
                      index === steps.length - 1 ? (
                        <Typography variant="caption">Last step</Typography>
                      ) : null
                    }
                  >
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      {step.label}
                    </Typography>
                  </StepLabel>
                  <StepContent>
                    <Typography sx={{ mb: 2 }}>
                      {step.description}
                    </Typography>
                    <Box sx={{ mb: 2 }}>
                      <Button
                        variant="contained"
                        onClick={handleNext}
                        sx={{ mt: 1, mr: 1 }}
                      >
                        {index === steps.length - 1 ? 'Finish' : step.action}
                      </Button>
                      <Button
                        disabled={index === 0}
                        onClick={handleBack}
                        sx={{ mt: 1, mr: 1 }}
                      >
                        Back
                      </Button>
                    </Box>
                  </StepContent>
                </Step>
              ))}
            </Stepper>
            {activeStep === steps.length && (
              <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography sx={{ mb: 2 }}>
                  🎉 All steps completed! Your API gateway is ready to use.
                </Typography>
                <Button onClick={handleReset}>
                  Reset
                </Button>
              </Box>
            )}
          </Box>

          {/* Cards Section */}
          <Box sx={{ flex: 1 }}>
            <Box sx={{ 
              display: 'grid', 
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, 
              gap: 3 
            }}>
              {steps.map((step, index) => (
                <StepCard key={index}>
                  <CardContent sx={{ p: 3, textAlign: 'center' }}>
                    <Box
                      sx={{
                        width: 60,
                        height: 60,
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mx: 'auto',
                        mb: 2,
                        bgcolor: activeStep > index ? 'primary.main' : 'grey.100',
                        color: activeStep > index ? 'white' : 'text.secondary',
                        transition: 'all 0.3s ease',
                      }}
                    >
                      {step.icon}
                    </Box>
                    <Typography
                      variant="h6"
                      sx={{
                        fontWeight: 600,
                        mb: 1,
                        color: activeStep >= index ? 'primary.main' : 'text.secondary',
                      }}
                    >
                      {step.label}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'text.secondary',
                      }}
                    >
                      {step.description}
                    </Typography>
                  </CardContent>
                </StepCard>
              ))}
            </Box>
          </Box>
        </Box>

        <Box sx={{ textAlign: 'center', mt: 6 }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 2 }}>
            Need Help?
          </Typography>
          <Typography variant="body1" sx={{ mb: 3, color: 'text.secondary' }}>
            Check out our documentation or talk to our engineering team
          </Typography>
          <Box sx={{ 
            display: 'flex', 
            gap: 2, 
            justifyContent: 'center', 
            flexWrap: 'wrap' 
          }}>
            <Button variant="outlined" size="large">
              View Documentation
            </Button>
            <Button variant="contained" size="large">
              Talk to Engineer
            </Button>
          </Box>
        </Box>
      </Container>
    </QuickStartSection>
  );
};

export default QuickStart;