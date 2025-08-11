import React, { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Button,
  Chip,
  Paper,
  Tabs,
  Tab,
} from '@mui/material'
import {
  Description as DocIcon,
  Api as ApiIcon,
  Code as CodeIcon,
  School as TutorialIcon,
  Help as HelpIcon,
  Launch as LaunchIcon,
  GetApp as DownloadIcon,
} from '@mui/icons-material'

const Documentation: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0)

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  const documentationSections = [
    {
      title: 'API Reference',
      icon: <ApiIcon />,
      description: 'Complete API documentation with endpoints, parameters, and examples',
      items: [
        'Authentication API',
        'API Key Management',
        'Rate Limiting API',
        'Analytics API',
        'Webhook API',
        'Tenant Management API',
      ],
      link: '/api-docs',
    },
    {
      title: 'Getting Started',
      icon: <TutorialIcon />,
      description: 'Quick start guides and tutorials for new users',
      items: [
        'Installation Guide',
        'First API Key Setup',
        'Basic Configuration',
        'Testing Your Setup',
        'Common Use Cases',
      ],
      link: '/getting-started',
    },
    {
      title: 'SDK Documentation',
      icon: <CodeIcon />,
      description: 'Software Development Kits for various programming languages',
      items: [
        'JavaScript/Node.js SDK',
        'Python SDK',
        'Java SDK',
        'Go SDK',
        'PHP SDK',
        'Ruby SDK',
      ],
      link: '/sdk-docs',
    },
    {
      title: 'Integration Guides',
      icon: <DocIcon />,
      description: 'Step-by-step integration guides for popular platforms',
      items: [
        'React Integration',
        'Vue.js Integration',
        'Angular Integration',
        'Express.js Integration',
        'Django Integration',
        'Spring Boot Integration',
      ],
      link: '/integrations',
    },
  ]

  const quickLinks = [
    {
      title: 'OpenAPI Specification',
      description: 'Download the complete OpenAPI 3.0 specification',
      action: 'Download',
      icon: <DownloadIcon />,
    },
    {
      title: 'Postman Collection',
      description: 'Import our API collection into Postman',
      action: 'Import',
      icon: <LaunchIcon />,
    },
    {
      title: 'Interactive API Explorer',
      description: 'Test API endpoints directly in your browser',
      action: 'Open',
      icon: <LaunchIcon />,
    },
    {
      title: 'Code Examples Repository',
      description: 'Browse code examples on GitHub',
      action: 'View',
      icon: <LaunchIcon />,
    },
  ]

  const tutorials = [
    {
      title: 'Building Your First API Gateway',
      difficulty: 'Beginner',
      duration: '15 min',
      description: 'Learn how to set up your first API gateway with authentication and rate limiting.',
    },
    {
      title: 'Advanced Rate Limiting Strategies',
      difficulty: 'Intermediate',
      duration: '25 min',
      description: 'Implement complex rate limiting rules based on user tiers and API endpoints.',
    },
    {
      title: 'Multi-Tenant Architecture Setup',
      difficulty: 'Advanced',
      duration: '45 min',
      description: 'Configure multi-tenant isolation with separate analytics and billing.',
    },
    {
      title: 'Custom Policy Development',
      difficulty: 'Advanced',
      duration: '35 min',
      description: 'Create custom policies for request transformation and business logic.',
    },
  ]

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return 'success'
      case 'Intermediate': return 'warning'
      case 'Advanced': return 'error'
      default: return 'default'
    }
  }

  const tabContent = [
    // Documentation Tab
    <Grid container spacing={3} key="docs">
      {documentationSections.map((section, index) => (
        <Grid item xs={12} md={6} key={index}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Box sx={{ mr: 2, color: 'primary.main' }}>
                  {section.icon}
                </Box>
                <Typography variant="h6">
                  {section.title}
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {section.description}
              </Typography>
              <List dense>
                {section.items.map((item, itemIndex) => (
                  <ListItem key={itemIndex} sx={{ py: 0.5 }}>
                    <ListItemText
                      primary={item}
                      primaryTypographyProps={{ variant: 'body2' }}
                    />
                  </ListItem>
                ))}
              </List>
              <Box sx={{ mt: 2 }}>
                <Button
                  variant="outlined"
                  size="small"
                  endIcon={<LaunchIcon />}
                >
                  View Documentation
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>,

    // Tutorials Tab
    <Grid container spacing={3} key="tutorials">
      {tutorials.map((tutorial, index) => (
        <Grid item xs={12} md={6} key={index}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Typography variant="h6">
                  {tutorial.title}
                </Typography>
                <Chip
                  label={tutorial.difficulty}
                  color={getDifficultyColor(tutorial.difficulty) as any}
                  size="small"
                />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {tutorial.description}
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Duration: {tutorial.duration}
                </Typography>
                <Button variant="contained" size="small">
                  Start Tutorial
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>,

    // Quick Links Tab
    <Grid container spacing={3} key="quick-links">
      {quickLinks.map((link, index) => (
        <Grid item xs={12} sm={6} key={index}>
          <Card sx={{ cursor: 'pointer', '&:hover': { elevation: 4 } }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Box sx={{ mr: 2, color: 'primary.main' }}>
                  {link.icon}
                </Box>
                <Typography variant="h6">
                  {link.title}
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {link.description}
              </Typography>
              <Button variant="outlined" size="small">
                {link.action}
              </Button>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>,
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <DocIcon sx={{ mr: 2, fontSize: 32 }} />
        <Typography variant="h4">Documentation Center</Typography>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Documentation" />
          <Tab label="Tutorials" />
          <Tab label="Quick Links" />
        </Tabs>
      </Paper>

      <Box sx={{ mt: 3 }}>
        {tabContent[activeTab]}
      </Box>

      {/* Help Section */}
      <Card sx={{ mt: 4 }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
            <HelpIcon sx={{ mr: 2, color: 'primary.main' }} />
            <Typography variant="h6">Need Help?</Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Can't find what you're looking for? Our support team is here to help.
          </Typography>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button variant="contained">
              Contact Support
            </Button>
            <Button variant="outlined">
              Community Forum
            </Button>
            <Button variant="outlined">
              Report Issue
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  )
}

export default Documentation