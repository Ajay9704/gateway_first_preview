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
  Checkbox,
  TableSortLabel,
} from '@mui/material'
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Block as RevokeIcon,
  Analytics as AnalyticsIcon,
  TrendingUp as TrendingUpIcon,
} from '@mui/icons-material'
import { format } from 'date-fns'
import { APIKey } from '../../../services/apiKeyService'

interface APIKeysTableProps {
  apiKeys: APIKey[]
  loading: boolean
  selectedKeys: number[]
  onEdit: (keyId: number) => void
  onDelete: (keyId: number) => void
  onRevoke: (keyId: number) => void
  onViewUsage: (keyId: number) => void
  onSelectAll: (checked: boolean) => void
  onSelectKey: (keyId: number, checked: boolean) => void
}

const APIKeysTable: React.FC<APIKeysTableProps> = ({
  apiKeys,
  loading,
  selectedKeys,
  onEdit,
  onDelete,
  onRevoke,
  onViewUsage,
  onSelectAll,
  onSelectKey,
}) => {
  const isAllSelected = apiKeys.length > 0 && selectedKeys.length === apiKeys.length
  const isIndeterminate = selectedKeys.length > 0 && selectedKeys.length < apiKeys.length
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
            <TableCell padding="checkbox">
              <Checkbox
                indeterminate={isIndeterminate}
                checked={isAllSelected}
                onChange={(e) => onSelectAll(e.target.checked)}
              />
            </TableCell>
            <TableCell>Name</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Rate Limit</TableCell>
            <TableCell>Usage</TableCell>
            <TableCell>Performance</TableCell>
            <TableCell>Last Used</TableCell>
            <TableCell>Created</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {apiKeys.map((apiKey) => {
            const isSelected = selectedKeys.includes(apiKey.id)
            const usagePercentage = apiKey.rate_limit && apiKey.usage_stats 
              ? Math.min((apiKey.usage_stats.requests_today / apiKey.rate_limit) * 100, 100)
              : 0

            return (
              <TableRow key={apiKey.id} selected={isSelected}>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={isSelected}
                    onChange={(e) => onSelectKey(apiKey.id, e.target.checked)}
                  />
                </TableCell>
                <TableCell>
                  <Box>
                    <Typography variant="subtitle2">{apiKey.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {apiKey.key_hash.substring(0, 8)}...
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <Chip
                    label={apiKey.is_active ? 'Active' : 'Inactive'}
                    color={apiKey.is_active ? 'success' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {apiKey.rate_limit ? `${apiKey.rate_limit}/hour` : 'Unlimited'}
                </TableCell>
                <TableCell>
                  {apiKey.usage_stats ? (
                    <Box>
                      <Typography variant="body2">
                        {apiKey.usage_stats.total_requests.toLocaleString()} total
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {apiKey.usage_stats.requests_today} today
                      </Typography>
                      {apiKey.rate_limit && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                          <Box
                            sx={{
                              width: 40,
                              height: 4,
                              backgroundColor: 'grey.300',
                              borderRadius: 2,
                              overflow: 'hidden',
                            }}
                          >
                            <Box
                              sx={{
                                width: `${usagePercentage}%`,
                                height: '100%',
                                backgroundColor: usagePercentage > 80 ? 'error.main' : 
                                                usagePercentage > 60 ? 'warning.main' : 'success.main',
                              }}
                            />
                          </Box>
                          <Typography variant="caption" color="text.secondary">
                            {usagePercentage.toFixed(0)}%
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  ) : (
                    'No data'
                  )}
                </TableCell>
                <TableCell>
                  {apiKey.usage_stats ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TrendingUpIcon 
                        fontSize="small" 
                        color={apiKey.usage_stats.last_24h_requests > apiKey.usage_stats.requests_today ? 'success' : 'action'}
                      />
                      <Typography variant="caption">
                        {apiKey.usage_stats.last_24h_requests} req/24h
                      </Typography>
                    </Box>
                  ) : (
                    'No data'
                  )}
                </TableCell>
                <TableCell>
                  {apiKey.last_used_at
                    ? format(new Date(apiKey.last_used_at), 'MMM dd, yyyy HH:mm')
                    : 'Never'}
                </TableCell>
                <TableCell>
                  {format(new Date(apiKey.created_at), 'MMM dd, yyyy')}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="View Usage Analytics">
                    <IconButton size="small" onClick={() => onViewUsage(apiKey.id)}>
                      <AnalyticsIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => onEdit(apiKey.id)}>
                      <EditIcon />
                    </IconButton>
                  </Tooltip>
                  {apiKey.is_active && (
                    <Tooltip title="Revoke">
                      <IconButton
                        size="small"
                        color="warning"
                        onClick={() => onRevoke(apiKey.id)}
                      >
                        <RevokeIcon />
                      </IconButton>
                    </Tooltip>
                  )}
                  <Tooltip title="Delete">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => onDelete(apiKey.id)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            )
          })}
          {apiKeys.length === 0 && (
            <TableRow>
              <TableCell colSpan={9} align="center">
                <Typography variant="body2" color="text.secondary">
                  No API keys found. Create your first API key to get started.
                </Typography>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default APIKeysTable