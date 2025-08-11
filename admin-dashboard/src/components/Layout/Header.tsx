import React, { useState, useEffect } from 'react'
import {
  Toolbar,
  Typography,
  IconButton,
  Box,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  Chip,
  Badge,
} from '@mui/material'
import {
  Menu as MenuIcon,
  AccountCircle,
  Notifications,
  Settings,
  Logout,
  Search,
  HelpOutline,
} from '@mui/icons-material'
import { useAuth } from '../../contexts/AuthContext'
import EnvironmentSwitcher from '../Environment/EnvironmentSwitcher'
import { Environment } from '../../types/environment'

interface HeaderProps {
  onMenuClick: () => void
}

const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, logout } = useAuth()
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null)
  const [currentEnvironment, setCurrentEnvironment] = useState<Environment | undefined>()

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget)
  }

  const handleClose = () => {
    setAnchorEl(null)
  }

  const handleLogout = () => {
    logout()
    handleClose()
  }

  const handleEnvironmentChange = (environment: Environment) => {
    setCurrentEnvironment(environment)
    // Store current environment in localStorage for persistence
    localStorage.setItem('currentEnvironment', JSON.stringify(environment))
  }

  // Load current environment from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('currentEnvironment')
    if (stored) {
      try {
        setCurrentEnvironment(JSON.parse(stored))
      } catch (error) {
        console.error('Error parsing stored environment:', error)
      }
    }
  }, [])

  return (
    <Toolbar sx={{ px: 3, py: 1 }}>
      <IconButton
        color="inherit"
        aria-label="open drawer"
        edge="start"
        onClick={onMenuClick}
        sx={{ 
          mr: 2, 
          display: { md: 'none' },
          borderRadius: 2,
          '&:hover': {
            backgroundColor: 'rgba(99, 102, 241, 0.1)',
          }
        }}
      >
        <MenuIcon />
      </IconButton>

      <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', gap: 3 }}>
        <Typography variant="h6" fontWeight="bold" noWrap component="div">
          API Gateway Platform
        </Typography>
        
        <Chip
          label="v2.0"
          size="small"
          color="primary"
          variant="outlined"
          sx={{ 
            fontWeight: 500,
            display: { xs: 'none', sm: 'flex' }
          }}
        />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <EnvironmentSwitcher
          currentEnvironment={currentEnvironment}
          onEnvironmentChange={handleEnvironmentChange}
        />
        
        <IconButton 
          color="inherit"
          sx={{ 
            borderRadius: 2,
            '&:hover': {
              backgroundColor: 'rgba(99, 102, 241, 0.1)',
            }
          }}
        >
          <Search />
        </IconButton>

        <IconButton 
          color="inherit"
          sx={{ 
            borderRadius: 2,
            '&:hover': {
              backgroundColor: 'rgba(99, 102, 241, 0.1)',
            }
          }}
        >
          <HelpOutline />
        </IconButton>
        
        <IconButton 
          color="inherit"
          sx={{ 
            borderRadius: 2,
            '&:hover': {
              backgroundColor: 'rgba(99, 102, 241, 0.1)',
            }
          }}
        >
          <Badge badgeContent={3} color="error">
            <Notifications />
          </Badge>
        </IconButton>

        <IconButton
          size="large"
          aria-label="account of current user"
          aria-controls="menu-appbar"
          aria-haspopup="true"
          onClick={handleMenu}
          color="inherit"
          sx={{ 
            ml: 1,
            borderRadius: 2,
            '&:hover': {
              backgroundColor: 'rgba(99, 102, 241, 0.1)',
            }
          }}
        >
          <Avatar 
            sx={{ 
              width: 36, 
              height: 36,
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              fontWeight: 600
            }}
          >
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </Avatar>
        </IconButton>

        <Menu
          id="menu-appbar"
          anchorEl={anchorEl}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: 'right',
          }}
          keepMounted
          transformOrigin={{
            vertical: 'top',
            horizontal: 'right',
          }}
          open={Boolean(anchorEl)}
          onClose={handleClose}
          PaperProps={{
            sx: {
              mt: 1,
              borderRadius: 3,
              minWidth: 200,
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06)',
            }
          }}
        >
          <MenuItem disabled sx={{ py: 2 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight="bold">
                {user?.name || 'User'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user?.email || 'user@example.com'}
              </Typography>
            </Box>
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleClose} sx={{ py: 1.5 }}>
            <AccountCircle sx={{ mr: 2, color: 'text.secondary' }} />
            Profile Settings
          </MenuItem>
          <MenuItem onClick={handleClose} sx={{ py: 1.5 }}>
            <Settings sx={{ mr: 2, color: 'text.secondary' }} />
            Preferences
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleLogout} sx={{ py: 1.5, color: 'error.main' }}>
            <Logout sx={{ mr: 2 }} />
            Sign Out
          </MenuItem>
        </Menu>
      </Box>
    </Toolbar>
  )
}

export default Header