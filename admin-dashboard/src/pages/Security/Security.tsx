import React, { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  Tabs,
  Tab,
  Alert,
  LinearProgress,
  Switch,
  FormControlLabel,
} from '@mui/material'
import {
  Security as SecurityIcon,
  Warning as WarningIcon,
  Shield as ShieldIcon,
  Block as BlockIcon,
  VpnLock as VpnLockIcon,
  Gavel as GavelIcon,
} from '@mui/icons-material'
import { useQuery } from '@tanstack/react-query'

interface SecurityData {
  threat_summary: {
    blocked_requests: number
    suspicious_ips: number
    failed_auth_attempts: number
    rate_limit_violations: number
  }
  security_events: Array<{
    id: string
    timestamp: string
    type: string
    severity: string
    ip_address: string
    description: string
    action_taken: string
  }>
  ip_blacklist: Array<{
    ip_address: string
    reason: string
    added_date: string
    expires_date?: string
  }>
  security_settings: {
    ip_filtering_enabled: boolean
    rate_limiting_enabled: boolean
    ddos_protection_enabled: boolean
    geo_blocking_enabled: boolean
    bot_protection_enabled: boolean
  }
}

const Security: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0)

  const { data: securityData, isLoading, error } = useQuery({
    queryKey: ['security-data'],
    queryFn: async (): Promise<SecurityData> => {
      // Mock data for now
      return {
        threat_summary: {
          blocked_requests: 1247,
          suspicious_ips: 23,
          failed_auth_attempts: 156,
          rate_limit_violations: 89,
        },
        security_events: [
          {
            id: 'SEC-001',
            timestamp: '2024-01-10T10:30:00Z',
            type: 'Suspicious Activity',
            severity: 'high',
            ip_address: '192.168.1.100',
            description: 'Multiple failed authentication attempts',
            action_taken: 'IP temporarily blocked',
          },
          {
            id: 'SEC-002',
            timestamp: '2024-01-10T09:15:00Z',
            type: 'Rate Limit Violation',
            severity: 'medium',
            ip_address: '10.0.0.50',
            description: 'Exceeded API rate limit by 300%',
            action_taken: 'Request throttled',
          },
          {
            id: 'SEC-003',
            timestamp: '2024-01-10T08:45:00Z',
            type: 'DDoS Attempt',
            severity: 'critical',
            ip_address: '203.0.113.0',
            description: 'High volume of requests detected',
            action_taken: 'IP blocked permanently',
          },
        ],
        ip_blacklist: [
          {
            ip_address: '203.0.113.0',
            reason: 'DDoS Attack',
            added_date: '2024-01-10T08:45:00Z',
          },
          {
            ip_address: '192.168.1.100',
            reason: 'Brute Force Attack',
            added_date: '2024-01-10T10:30:00Z',
            expires_date: '2024-01-11T10:30:00Z',
          },
        ],
        security_settings: {
          ip_filtering_enabled: true,
          rate_limiting_enabled: true,
          ddos_protection_enabled: true,
          geo_blocking_enabled: false,
          bot_protection_enabled: true,
        },
      }
    },
  })

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'error'
      case 'high': return 'warning'
      case 'medium': return 'info'
      case 'low': return 'success'
      default: return 'default'
    }
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load security data. Please try again.
      </Alert>
    )
  }

  if (isLoading) {
    return <LinearProgress />
  }

  const tabContent = [
    // Overview Tab
    <Box key="overview">
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <BlockIcon color="error" sx={{ mr: 1 }} />
                <Typography variant="h6">Blocked Requests</Typography>
              </Box>
              <Typography variant="h4" color="error.main">
                {securityData?.threat_summary.blocked_requests.toLocaleString()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Last 24 hours
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <WarningIcon color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Suspicious IPs</Typography>
              </Box>
              <Typography variant="h4" color="warning.main">
                {securityData?.threat_summary.suspicious_ips}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Currently monitored
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <VpnLockIcon color="info" sx={{ mr: 1 }} />
                <Typography variant="h6">Failed Auth</Typography>
              </Box>
              <Typography variant="h4" color="info.main">
                {securityData?.threat_summary.failed_auth_attempts}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Last 24 hours
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <GavelIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Rate Limit Violations</Typography>
              </Box>
              <Typography variant="h4" color="primary.main">
                {securityData?.threat_summary.rate_limit_violations}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Last 24 hours
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Recent Security Events
              </Typography>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Time</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Severity</TableCell>
                      <TableCell>IP Address</TableCell>
                      <TableCell>Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {securityData?.security_events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>
                          {new Date(event.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>{event.type}</TableCell>
                        <TableCell>
                          <Chip
                            label={event.severity}
                            color={getSeverityColor(event.severity) as any}
                            size="small"
                          />
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace' }}>
                          {event.ip_address}
                        </TableCell>
                        <TableCell>{event.action_taken}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Security Settings
              </Typography>
              <Box sx={{ mt: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={securityData?.security_settings.ip_filtering_enabled}
                      color="primary"
                    />
                  }
                  label="IP Filtering"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={securityData?.security_settings.rate_limiting_enabled}
                      color="primary"
                    />
                  }
                  label="Rate Limiting"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={securityData?.security_settings.ddos_protection_enabled}
                      color="primary"
                    />
                  }
                  label="DDoS Protection"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={securityData?.security_settings.geo_blocking_enabled}
                      color="primary"
                    />
                  }
                  label="Geo Blocking"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={securityData?.security_settings.bot_protection_enabled}
                      color="primary"
                    />
                  }
                  label="Bot Protection"
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>,

    // IP Blacklist Tab
    <Box key="blacklist">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6">IP Blacklist</Typography>
        <Button variant="contained" color="error">
          Add IP to Blacklist
        </Button>
      </Box>
      
      <Card>
        <CardContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>IP Address</TableCell>
                  <TableCell>Reason</TableCell>
                  <TableCell>Added Date</TableCell>
                  <TableCell>Expires</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {securityData?.ip_blacklist.map((entry, index) => (
                  <TableRow key={index}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>
                      {entry.ip_address}
                    </TableCell>
                    <TableCell>{entry.reason}</TableCell>
                    <TableCell>
                      {new Date(entry.added_date).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {entry.expires_date 
                        ? new Date(entry.expires_date).toLocaleDateString()
                        : 'Permanent'
                      }
                    </TableCell>
                    <TableCell>
                      <Button size="small" color="error">
                        Remove
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Box>,
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <SecurityIcon sx={{ mr: 2, fontSize: 32 }} />
        <Typography variant="h4">Security Dashboard</Typography>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Overview" />
          <Tab label="IP Blacklist" />
        </Tabs>
      </Paper>

      <Box sx={{ mt: 3 }}>
        {tabContent[activeTab]}
      </Box>
    </Box>
  )
}

export default Security