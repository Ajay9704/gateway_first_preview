import React, { useState } from 'react'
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
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { tenantService, CreateTenantRequest } from '../../../services/tenantService'

interface CreateTenantDialogProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

const plans = [
  { value: 'free', label: 'Free' },
  { value: 'basic', label: 'Basic' },
  { value: 'pro', label: 'Pro' },
  { value: 'enterprise', label: 'Enterprise' },
]

const CreateTenantDialog: React.FC<CreateTenantDialogProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<CreateTenantRequest>({
    name: '',
    slug: '',
    plan: 'free',
    settings: {},
  })
  const [error, setError] = useState('')

  const createMutation = useMutation({
    mutationFn: tenantService.createTenant,
    onSuccess: () => {
      onSuccess()
      setError('')
      setFormData({
        name: '',
        slug: '',
        plan: 'free',
        settings: {},
      })
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to create tenant')
    },
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await createMutation.mutateAsync(formData)
  }

  const handleClose = () => {
    setFormData({
      name: '',
      slug: '',
      plan: 'free',
      settings: {},
    })
    setError('')
    onClose()
  }

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value
    setFormData({
      ...formData,
      name,
      slug: generateSlug(name),
    })
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create New Tenant</DialogTitle>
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
            onChange={handleNameChange}
            sx={{ mb: 2 }}
          />

          <TextField
            margin="dense"
            label="Slug"
            fullWidth
            required
            value={formData.slug}
            onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
            helperText="URL-friendly identifier (auto-generated from name)"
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
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? 'Creating...' : 'Create Tenant'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default CreateTenantDialog