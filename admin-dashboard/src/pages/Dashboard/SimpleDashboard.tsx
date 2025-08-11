import React from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Container,
} from '@mui/material';
import { Refresh } from '@mui/icons-material';

const SimpleDashboard: React.FC = () => {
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

        {/* Simple Cards */}
        <Box display="flex" gap={3} flexWrap="wrap">
          <Card sx={{ minWidth: 300 }}>
            <CardContent>
              <Typography variant="h5" component="div" gutterBottom>
                API Keys
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Manage API keys, permissions, and access control
              </Typography>
              <Button variant="contained" sx={{ mt: 2 }}>
                Manage Keys
              </Button>
            </CardContent>
          </Card>

          <Card sx={{ minWidth: 300 }}>
            <CardContent>
              <Typography variant="h5" component="div" gutterBottom>
                Analytics
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Real-time metrics and performance insights
              </Typography>
              <Button variant="contained" sx={{ mt: 2 }}>
                View Analytics
              </Button>
            </CardContent>
          </Card>

          <Card sx={{ minWidth: 300 }}>
            <CardContent>
              <Typography variant="h5" component="div" gutterBottom>
                Developer Portal
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Interactive API documentation and testing
              </Typography>
              <Button variant="contained" sx={{ mt: 2 }}>
                Open Portal
              </Button>
            </CardContent>
          </Card>
        </Box>

        <Box mt={4}>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            sx={{ borderRadius: 2 }}
          >
            Refresh Dashboard
          </Button>
        </Box>
      </Container>
    </Box>
  );
};

export default SimpleDashboard;