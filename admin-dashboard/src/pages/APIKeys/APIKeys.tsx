import React, { useState, useMemo } from 'react'
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Alert,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  InputAdornment,
  Checkbox,
  FormControlLabel,
  Menu,
  ListItemText,
} from '@mui/material'
import { 
  Add as AddIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  MoreVert as MoreIcon,
} from '@mui/icons-material'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiKeyService } from '../../services/apiKeyService'
import APIKeysTable from './components/APIKeysTable'
import CreateAPIKeyDialog from './components/CreateAPIKeyDialog'
import EditAPIKeyDialog from './components/EditAPIKeyDialog'
import APIKeyUsageDialog from './components/APIKeyUsageDialog'

const APIKeys: React.FC = () => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [usageDialogOpen, setUsageDialogOpen] = useState(false)
  const [selectedKeyId, setSelectedKeyId] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [selectedKeys, setSelectedKeys] = useState<number[]>([])
  const [bulkMenuAnchor, setBulkMenuAnchor] = useState<null | HTMLElement>(null)
  const queryClient = useQueryClient()

  const {
    data: apiKeys,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['api-keys'],
    queryFn: apiKeyService.getAPIKeys,
  })

  const deleteKeyMutation = useMutation({
    mutationFn: apiKeyService.deleteAPIKey,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] })
    },
  })

  const revokeKeyMutation = useMutation({
    mutationFn: apiKeyService.revokeAPIKey,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] })
    },
  })

  const bulkDeleteMutation = useMutation({
    mutationFn: async (keyIds: number[]) => {
      await Promise.all(keyIds.map(id => apiKeyService.deleteAPIKey(id)))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] })
      setSelectedKeys([])
    },
  })

  const bulkRevokeMutation = useMutation({
    mutationFn: async (keyIds: number[]) => {
      await Promise.all(keyIds.map(id => apiKeyService.revokeAPIKey(id)))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] })
      setSelectedKeys([])
    },
  })

  // Filter and search logic
  const filteredApiKeys = useMemo(() => {
    if (!apiKeys) return []
    
    return apiKeys.filter(key => {
      const matchesSearch = key.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           key.key_hash.toLowerCase().includes(searchTerm.toLowerCase())
      
      const matchesStatus = statusFilter === 'all' || 
                           (statusFilter === 'active' && key.is_active) ||
                           (statusFilter === 'inactive' && !key.is_active)
      
      return matchesSearch && matchesStatus
    })
  }, [apiKeys, searchTerm, statusFilter])

  const handleEdit = (keyId: number) => {
    setSelectedKeyId(keyId)
    setEditDialogOpen(true)
  }

  const handleDelete = async (keyId: number) => {
    if (window.confirm('Are you sure you want to delete this API key?')) {
      await deleteKeyMutation.mutateAsync(keyId)
    }
  }

  const handleRevoke = async (keyId: number) => {
    if (window.confirm('Are you sure you want to revoke this API key?')) {
      await revokeKeyMutation.mutateAsync(keyId)
    }
  }

  const handleCreateSuccess = () => {
    setCreateDialogOpen(false)
    queryClient.invalidateQueries({ queryKey: ['api-keys'] })
  }

  const handleEditSuccess = () => {
    setEditDialogOpen(false)
    setSelectedKeyId(null)
    queryClient.invalidateQueries({ queryKey: ['api-keys'] })
  }

  const handleViewUsage = (keyId: number) => {
    setSelectedKeyId(keyId)
    setUsageDialogOpen(true)
  }

  const handleBulkAction = (action: 'delete' | 'revoke') => {
    setBulkMenuAnchor(null)
    
    if (action === 'delete') {
      if (window.confirm(`Are you sure you want to delete ${selectedKeys.length} API keys?`)) {
        bulkDeleteMutation.mutate(selectedKeys)
      }
    } else if (action === 'revoke') {
      if (window.confirm(`Are you sure you want to revoke ${selectedKeys.length} API keys?`)) {
        bulkRevokeMutation.mutate(selectedKeys)
      }
    }
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedKeys(filteredApiKeys.map(key => key.id))
    } else {
      setSelectedKeys([])
    }
  }

  const handleSelectKey = (keyId: number, checked: boolean) => {
    if (checked) {
      setSelectedKeys(prev => [...prev, keyId])
    } else {
      setSelectedKeys(prev => prev.filter(id => id !== keyId))
    }
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load API keys. Please try again.
      </Alert>
    )
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">API Keys</Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          {selectedKeys.length > 0 && (
            <Button
              variant="outlined"
              startIcon={<MoreIcon />}
              onClick={(e) => setBulkMenuAnchor(e.currentTarget)}
            >
              Bulk Actions ({selectedKeys.length})
            </Button>
          )}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            Create API Key
          </Button>
        </Box>
      </Box>

      {/* Search and Filter Controls */}
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              placeholder="Search API keys..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
              sx={{ minWidth: 300 }}
            />
            
            <FormControl sx={{ minWidth: 120 }}>
              <InputLabel>Status</InputLabel>
              <Select
                value={statusFilter}
                label="Status"
                onChange={(e) => setStatusFilter(e.target.value as any)}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </Select>
            </FormControl>

            {(searchTerm || statusFilter !== 'all') && (
              <Chip
                label={`${filteredApiKeys.length} results`}
                color="primary"
                variant="outlined"
              />
            )}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <APIKeysTable
            apiKeys={filteredApiKeys}
            loading={isLoading}
            selectedKeys={selectedKeys}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onRevoke={handleRevoke}
            onViewUsage={handleViewUsage}
            onSelectAll={handleSelectAll}
            onSelectKey={handleSelectKey}
          />
        </CardContent>
      </Card>

      <CreateAPIKeyDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {selectedKeyId && (
        <EditAPIKeyDialog
          open={editDialogOpen}
          keyId={selectedKeyId}
          onClose={() => {
            setEditDialogOpen(false)
            setSelectedKeyId(null)
          }}
          onSuccess={handleEditSuccess}
        />
      )}

      {selectedKeyId && (
        <APIKeyUsageDialog
          open={usageDialogOpen}
          keyId={selectedKeyId}
          onClose={() => {
            setUsageDialogOpen(false)
            setSelectedKeyId(null)
          }}
        />
      )}

      {/* Bulk Actions Menu */}
      <Menu
        anchorEl={bulkMenuAnchor}
        open={Boolean(bulkMenuAnchor)}
        onClose={() => setBulkMenuAnchor(null)}
      >
        <MenuItem onClick={() => handleBulkAction('revoke')}>
          <ListItemText>Revoke Selected</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleBulkAction('delete')}>
          <ListItemText>Delete Selected</ListItemText>
        </MenuItem>
      </Menu>
    </Box>
  )
}

export default APIKeys