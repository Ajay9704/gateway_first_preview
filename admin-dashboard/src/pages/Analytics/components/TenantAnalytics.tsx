import React, { useState, useEffect } from 'react'
import {
  Box,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  LinearProgress,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { analyticsService } from '../../../services/analyticsService'
import { tenantService } from '../../../services/tenantService'

interface TenantMetrics {
  tenant_id: string
  tenant_name: string
  total_requests: number
  total_errors: number
  avg_response_time: number
  unique_api_keys: number
  bandwidth_used: number
  error_rate: number
  top_endpoints: Array<{
    endpoint: string
    requests: number
    avg_response_time: number
  }>
}

interface TenantAnalyticsProps {
  period: string
  selectedTenant?: string
  onTenantChange?: (tenantId: string) => void
}

const TenantAnalytics: React.FC<TenantAnalyticsProps> = ({
  period,
  selectedTenant,
  onTenantChange,
}) => {
  const [viewMode, setViewMode] = useState<'overview' | 'detailed'>('overview')

  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantService.getTenants(),
  })

  const { data: tenantMetrics, isLoading } = useQuery({
    queryKey: ['tenant-analytics', period, selectedTenant],
    queryFn: () => analyticsService.getTenantMetrics(period, selectedTenant),
    enabled: !!selectedTenant,
  })

  const { data: allTenantsMetrics, isLoading: allTenantsLoading } = useQuery({
    queryKey: ['all-tenants-analytics', period],
    queryFn: () => analyticsService.getAllTenantsMetrics(period),
    enabled: !selectedTenant,
  })

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getErrorRateColor = (errorRate: number): 'success' | 'warning' | 'error' => {
    if (errorRate < 1) return 'success'
    if (errorRate < 5) return 'warning'
    return 'error'
  }

  if (selectedTenant && tenantMetrics) {
    // Detailed view for specific tenant
    return (
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h6">
            Tenant Analytics: {tenantMetrics.tenant_name}
          </Typography>
          
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>View</InputLabel>
            <Select
              value={viewMode}
              label="View"
              onChange={(e) => setViewMode(e.target.value as any)}
            >
              <MenuItem value="overview">Overview</MenuItem>
              <MenuItem value="detailed">Detailed</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Grid container spacing={3}>
          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="primary">
                  {tenantMetrics.total_requests.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Requests
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="error">
                  {tenantMetrics.total_errors.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Errors
                </Typography>
                <Chip
                  label={`${tenantMetrics.error_rate.toFixed(2)}%`}
                  color={getErrorRateColor(tenantMetrics.error_rate)}
                  size="small"
                  sx={{ mt: 1 }}
                />
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="warning.main">
                  {tenantMetrics.avg_response_time}ms
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Avg Response Time
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" color="info.main">
                  {tenantMetrics.unique_api_keys}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Active API Keys
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Top Endpoints
                </Typography>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Endpoint</TableCell>
                        <TableCell align="right">Requests</TableCell>
                        <TableCell align="right">Avg Response Time</TableCell>
                        <TableCell align="right">% of Total</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tenantMetrics.top_endpoints.map((endpoint, index) => (
                        <TableRow key={index}>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                            {endpoint.endpoint}
                          </TableCell>
                          <TableCell align="right">
                            {endpoint.requests.toLocaleString()}
                          </TableCell>
                          <TableCell align="right">
                            {endpoint.avg_response_time}ms
                          </TableCell>
                          <TableCell align="right">
                            {((endpoint.requests / tenantMetrics.total_requests) * 100).toFixed(1)}%
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    )
  }

  // Overview of all tenants
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6">All Tenants Overview</Typography>
        
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Select Tenant</InputLabel>
          <Select
            value={selectedTenant || ''}
            label="Select Tenant"
            onChange={(e) => onTenantChange?.(e.target.value)}
          >
            <MenuItem value="">All Tenants</MenuItem>
            {tenants?.map((tenant) => (
              <MenuItem key={tenant.id} value={tenant.id}>
                {tenant.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {allTenantsLoading ? (
        <LinearProgress />
      ) : (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Tenant Comparison
            </Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Tenant</TableCell>
                    <TableCell align="right">Requests</TableCell>
                    <TableCell align="right">Errors</TableCell>
                    <TableCell align="right">Error Rate</TableCell>
                    <TableCell align="right">Avg Response Time</TableCell>
                    <TableCell align="right">API Keys</TableCell>
                    <TableCell align="right">Bandwidth</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {allTenantsMetrics?.map((tenant: TenantMetrics) => (
                    <TableRow 
                      key={tenant.tenant_id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => onTenantChange?.(tenant.tenant_id)}
                    >
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          {tenant.tenant_name}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        {tenant.total_requests.toLocaleString()}
                      </TableCell>
                      <TableCell align="right">
                        {tenant.total_errors.toLocaleString()}
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          label={`${tenant.error_rate.toFixed(2)}%`}
                          color={getErrorRateColor(tenant.error_rate)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell align="right">
                        {tenant.avg_response_time}ms
                      </TableCell>
                      <TableCell align="right">
                        {tenant.unique_api_keys}
                      </TableCell>
                      <TableCell align="right">
                        {formatBytes(tenant.bandwidth_used)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

export default TenantAnalytics