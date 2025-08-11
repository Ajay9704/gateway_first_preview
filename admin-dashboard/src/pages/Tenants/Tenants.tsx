import React, { useState } from 'react'
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Alert,
} from '@mui/material'
import { Add as AddIcon } from '@mui/icons-material'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tenantService } from '../../services/tenantService'
import TenantsTable from './components/TenantsTable'
import CreateTenantDialog from './components/CreateTenantDialog'
import EditTenantDialog from './components/EditTenantDialog'

const Tenants: React.FC = () => {
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null)
  const queryClient = useQueryClient()

  const {
    data: tenants,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantService.getTenants,
  })

  const deleteTenantMutation = useMutation({
    mutationFn: tenantService.deleteTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
  })

  const handleEdit = (tenantId: number) => {
    setSelectedTenantId(tenantId)
    setEditDialogOpen(true)
  }

  const handleDelete = async (tenantId: number) => {
    if (window.confirm('Are you sure you want to delete this tenant? This action cannot be undone.')) {
      await deleteTenantMutation.mutateAsync(tenantId)
    }
  }

  const handleCreateSuccess = () => {
    setCreateDialogOpen(false)
    queryClient.invalidateQueries({ queryKey: ['tenants'] })
  }

  const handleEditSuccess = () => {
    setEditDialogOpen(false)
    setSelectedTenantId(null)
    queryClient.invalidateQueries({ queryKey: ['tenants'] })
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load tenants. Please try again.
      </Alert>
    )
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Tenants</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateDialogOpen(true)}
        >
          Create Tenant
        </Button>
      </Box>

      <Card>
        <CardContent>
          <TenantsTable
            tenants={tenants || []}
            loading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        </CardContent>
      </Card>

      <CreateTenantDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {selectedTenantId && (
        <EditTenantDialog
          open={editDialogOpen}
          tenantId={selectedTenantId}
          onClose={() => {
            setEditDialogOpen(false)
            setSelectedTenantId(null)
          }}
          onSuccess={handleEditSuccess}
        />
      )}
    </Box>
  )
}

export default Tenants