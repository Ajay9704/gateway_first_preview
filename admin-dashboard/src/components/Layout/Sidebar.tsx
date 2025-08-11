import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Divider,
} from '@mui/material'
import {
  Dashboard as DashboardIcon,
  VpnKey as KeyIcon,
  Business as TenantIcon,
  Analytics as AnalyticsIcon,
  Settings as SettingsIcon,
  Api as ApiIcon,
  Public as EnvironmentIcon,
  Webhook as WebhookIcon,
  Policy as PolicyIcon,
  AttachMoney as BillingIcon,
  Security as SecurityIcon,
  Speed as PerformanceIcon,
  Group as UsersIcon,
  Description as DocsIcon,
} from '@mui/icons-material'

interface SidebarProps {
  onItemClick?: () => void
}

const menuItems = [
  {
    text: 'Dashboard',
    icon: <DashboardIcon />,
    path: '/dashboard',
  },
  {
    text: 'API Keys',
    icon: <KeyIcon />,
    path: '/api-keys',
  },
  {
    text: 'Users',
    icon: <UsersIcon />,
    path: '/users',
  },
  {
    text: 'Tenants',
    icon: <TenantIcon />,
    path: '/tenants',
  },
  {
    text: 'Environments',
    icon: <EnvironmentIcon />,
    path: '/environments',
  },
  {
    text: 'Policies',
    icon: <PolicyIcon />,
    path: '/policies',
  },
  {
    text: 'Webhooks',
    icon: <WebhookIcon />,
    path: '/webhooks',
  },
  {
    text: 'Analytics',
    icon: <AnalyticsIcon />,
    path: '/analytics',
  },
  {
    text: 'Billing',
    icon: <BillingIcon />,
    path: '/billing',
  },
  {
    text: 'Security',
    icon: <SecurityIcon />,
    path: '/security',
  },
  {
    text: 'Performance',
    icon: <PerformanceIcon />,
    path: '/performance',
  },
  {
    text: 'Documentation',
    icon: <DocsIcon />,
    path: '/documentation',
  },
  {
    text: 'Settings',
    icon: <SettingsIcon />,
    path: '/settings',
  },
]

const Sidebar: React.FC<SidebarProps> = ({ onItemClick }) => {
  const location = useLocation()
  const navigate = useNavigate()

  const handleItemClick = (path: string) => {
    navigate(path)
    onItemClick?.()
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
            }}
          >
            <ApiIcon />
          </Box>
          <Box>
            <Typography variant="h6" fontWeight="bold" noWrap>
              API Gateway
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              Professional Platform
            </Typography>
          </Box>
        </Box>
      </Toolbar>
      
      <Divider />
      
      <List sx={{ flexGrow: 1 }}>
        {menuItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              selected={location.pathname === item.path}
              onClick={() => handleItemClick(item.path)}
              sx={{
                '&.Mui-selected': {
                  backgroundColor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': {
                    backgroundColor: 'primary.dark',
                  },
                  '& .MuiListItemIcon-root': {
                    color: 'primary.contrastText',
                  },
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  )
}

export default Sidebar