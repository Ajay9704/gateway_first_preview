import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Box,
} from '@mui/material'
import { useQuery, useMutation } from '@tanstack/react-query'
import { tenantService, UpdateTenantRequest } from '../../../services/tenantService'

interface EditTenantDialogProps {
  open: boolean
  tenantId: number
  onClose: () => void
  onSuccess: () => void
}

const plans = [
  { value: 'free', label: 'Free' },
  { value: 'basic', label: 'Basic' },
  { value: 'pro', label: 'Pro' },
  { value: 'enterprise', label: 'Enterprise' },
]

const EditTenantDialog: React.FC<EditTenantDialogProps> = ({
  open,
  tenantId,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<UpdateTenantRequest>({
    name: '',
    slug: '',
    plan: 'free',
    settings: {},
  })
  const [error, setError] = useState('')

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenant', tenantId],
    queryFn: () => tenantService.getTenant(tenantId),
    enabled: open && !!tenantId,
  })

  const updateMutation = useMutation({
    mutationFn: (data: UpdateTenantRequest) =>
      tenantService.updateTenant(tenantId, data),
    onSuccess: () => {
      onSuccess()
      setError('')
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to update tenant')
    },
  })

  useEffect(() => {
    if (tenant) {
      setFormData({
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan,
        settings: tenant.settings,
      })
    }
  }, [tenant])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await updateMutation.mutateAsync(formData)
  }

  const handleClose = () => {
    setError('')
    onClose()
  }

  if (isLoading) {
    return (
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogContent>
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress />
          </Box>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Edit Tenant</DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <TextField
            autoFocus
            margin="dense"
            label="Tenant Name"
            fullWidth
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            sx={{ mb: 2 }}
          />

          <TextField
            margin="dense"
            label="Slug"
            fullWidth
            required
            value={formData.slug}
            onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
            helperText="URL-friendly identifier"
            sx={{ mb: 2 }}
          />

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Plan</InputLabel>
            <Select
              value={formData.plan}
              label="Plan"
              onChange={(e) =>
                setFormData({ ...formData, plan: e.target.value })
              }
            >
              {plans.map((plan) => (
                <MenuItem key={plan.value} value={plan.value}>
                  {plan.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Updating...' : 'Update Tenant'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default EditTenantDialog