import React, { useState } from 'react';
import { Box, Fab } from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import HomeIcon from '@mui/icons-material/Home';
import LandingPage from '../../pages/Landing/LandingPage';
import QuickStart from '../Dashboard/QuickStart';

const AppRouter: React.FC = () => {
  const [currentView, setCurrentView] = useState<'landing' | 'dashboard'>('landing');

  const toggleView = () => {
    setCurrentView(currentView === 'landing' ? 'dashboard' : 'landing');
  };

  const handleGetStarted = () => {
    setCurrentView('dashboard');
  };

  return (
    <Box sx={{ position: 'relative' }}>
      {currentView === 'landing' ? (
        <LandingPage onGetStarted={handleGetStarted} />
      ) : (
        <QuickStart />
      )}
      
      <Fab
        color="primary"
        aria-label="toggle view"
        onClick={toggleView}
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 1000,
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          '&:hover': {
            background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
          },
        }}
      >
        {currentView === 'landing' ? <DashboardIcon /> : <HomeIcon />}
      </Fab>
    </Box>
  );
};

export default AppRouter;