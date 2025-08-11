import React from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material'
import {
  Security as SecurityIcon,
  Notifications as NotificationsIcon,
  Storage as StorageIcon,
  Api as ApiIcon,
  Settings as SettingsIcon,
  AccountCircle as AccountIcon,
} from '@mui/icons-material'

const Settings: React.FC = () => {
  const settingsCategories = [
    {
      title: 'Account Settings',
      icon: <AccountIcon />,
      description: 'Manage your account preferences and profile information',
    },
    {
      title: 'Security',
      icon: <SecurityIcon />,
      description: 'Configure authentication, API keys, and security policies',
    },
    {
      title: 'Notifications',
      icon: <NotificationsIcon />,
      description: 'Set up alerts and notification preferences',
    },
    {
      title: 'API Configuration',
      icon: <ApiIcon />,
      description: 'Configure gateway settings, rate limits, and routing',
    },
    {
      title: 'Data & Storage',
      icon: <StorageIcon />,
      description: 'Manage data retention, backups, and storage settings',
    },
    {
      title: 'System Settings',
      icon: <SettingsIcon />,
      description: 'Advanced system configuration and maintenance',
    },
  ]

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Settings
      </Typography>

      <Grid container spacing={3}>
        {settingsCategories.map((category, index) => (
          <Grid xs={12} md={6} key={index}>
            <Card sx={{ height: '100%', cursor: 'pointer', '&:hover': { elevation: 4 } }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Box sx={{ mr: 2, color: 'primary.main' }}>
                    {category.icon}
                  </Box>
                  <Typography variant="h6">
                    {category.title}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {category.description}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card sx={{ mt: 4 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Quick Actions
          </Typography>
          <List>
            <ListItem sx={{ cursor: 'pointer' }}>
              <ListItemText
                primary="Change Password"
                secondary="Update your account password"
              />
            </ListItem>
            <Divider />
            <ListItem sx={{ cursor: 'pointer' }}>
              <ListItemText
                primary="Export Data"
                secondary="Download your account data and analytics"
              />
            </ListItem>
            <Divider />
            <ListItem sx={{ cursor: 'pointer' }}>
              <ListItemText
                primary="API Documentation"
                secondary="View API documentation and integration guides"
              />
            </ListItem>
            <Divider />
            <ListItem sx={{ cursor: 'pointer' }}>
              <ListItemText
                primary="Support"
                secondary="Contact support or view help documentation"
              />
            </ListItem>
          </List>
        </CardContent>
      </Card>
    </Box>
  )
}

export default Settings