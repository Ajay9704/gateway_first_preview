import React from 'react';
import { Box, CssBaseline, ThemeProvider } from '@mui/material';
import { createTheme } from '@mui/material/styles';
import Navigation from '../../components/Landing/Navigation';
import Hero from '../../components/Landing/Hero';
import FeatureGrid from '../../components/Landing/FeatureGrid';
import CodeShowcase from '../../components/Landing/CodeShowcase';
import MultiCloud from '../../components/Landing/MultiCloudSection';
import Testimonials from '../../components/Landing/Testimonials';
import Footer from '../../components/Landing/Footer';

const theme = createTheme({
  palette: {
    primary: {
      main: '#667eea',
    },
    secondary: {
      main: '#764ba2',
    },
    background: {
      default: '#ffffff',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontWeight: 700,
    },
    h2: {
      fontWeight: 700,
    },
    h3: {
      fontWeight: 700,
    },
    h4: {
      fontWeight: 600,
    },
    h5: {
      fontWeight: 600,
    },
    h6: {
      fontWeight: 600,
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: '8px',
          fontWeight: 600,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: '12px',
        },
      },
    },
  },
});

interface LandingPageProps {
  onGetStarted?: () => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted }) => {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh' }}>
        <Navigation />
        <Box sx={{ pt: '64px' }}>
          <Hero onGetStarted={onGetStarted} />
          <FeatureGrid />
          <CodeShowcase />
          <MultiCloud />
          <Testimonials />
          <Footer />
        </Box>
      </Box>
    </ThemeProvider>
  );
};

export default LandingPage;