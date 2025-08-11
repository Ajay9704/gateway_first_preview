import React from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  Typography,
  Box,
  CircularProgress,
  Tooltip,
} from '@mui/material'
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material'
import { format } from 'date-fns'
import { Tenant } from '../../../services/tenantService'

interface TenantsTableProps {
  tenants: Tenant[]
  loading: boolean
  onEdit: (tenantId: number) => void
  onDelete: (tenantId: number) => void
}

const getPlanColor = (plan: string) => {
  switch (plan.toLowerCase()) {
    case 'free':
      return 'default'
    case 'basic':
      return 'primary'
    case 'pro':
      return 'secondary'
    case 'enterprise':
      return 'success'
    default:
      return 'default'
  }
}

const TenantsTable: React.FC<TenantsTableProps> = ({
  tenants,
  loading,
  onEdit,
  onDelete,
}) => {
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>Slug</TableCell>
            <TableCell>Plan</TableCell>
            <TableCell>Statistics</TableCell>
            <TableCell>Created</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {tenants.map((tenant) => (
            <TableRow key={tenant.id}>
              <TableCell>
                <Typography variant="subtitle2">{tenant.name}</Typography>
              </TableCell>
              <TableCell>
                <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                  {tenant.slug}
                </Typography>
              </TableCell>
              <TableCell>
                <Chip
                  label={tenant.plan.toUpperCase()}
                  color={getPlanColor(tenant.plan) as any}
                  size="small"
                />
              </TableCell>
              <TableCell>
                {tenant.stats ? (
                  <Box>
                    <Typography variant="body2">
                      {tenant.stats.total_api_keys} API keys
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {tenant.stats.total_requests.toLocaleString()} requests
                    </Typography>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No data
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                {format(new Date(tenant.created_at), 'MMM dd, yyyy')}
              </TableCell>
              <TableCell align="right">
                <Tooltip title="Edit">
                  <IconButton size="small" onClick={() => onEdit(tenant.id)}>
                    <EditIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => onDelete(tenant.id)}
                  >
                    <DeleteIcon />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
          {tenants.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} align="center">
                <Typography variant="body2" color="text.secondary">
                  No tenants found. Create your first tenant to get started.
                </Typography>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default TenantsTable