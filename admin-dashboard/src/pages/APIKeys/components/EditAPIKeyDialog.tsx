import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  OutlinedInput,
  Alert,
  FormControlLabel,
  Switch,
  CircularProgress,
} from '@mui/material'
import { useQuery, useMutation } from '@tanstack/react-query'
import { apiKeyService, UpdateAPIKeyRequest } from '../../../services/apiKeyService'

interface EditAPIKeyDialogProps {
  open: boolean
  keyId: number
  onClose: () => void
  onSuccess: () => void
}

const availablePermissions = [
  'read:analytics',
  'write:analytics',
  'read:keys',
  'write:keys',
  'read:tenants',
  'write:tenants',
  'admin:all',
]

const EditAPIKeyDialog: React.FC<EditAPIKeyDialogProps> = ({
  open,
  keyId,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<UpdateAPIKeyRequest>({
    name: '',
    permissions: [],
    rate_limit: 1000,
    ip_whitelist: [],
    is_active: true,
  })
  const [error, setError] = useState('')

  const { data: apiKey, isLoading } = useQuery({
    queryKey: ['api-key', keyId],
    queryFn: () => apiKeyService.getAPIKey(keyId),
    enabled: open && !!keyId,
  })

  const updateMutation = useMutation({
    mutationFn: (data: UpdateAPIKeyRequest) =>
      apiKeyService.updateAPIKey(keyId, data),
    onSuccess: () => {
      onSuccess()
      setError('')
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to update API key')
    },
  })

  useEffect(() => {
    if (apiKey) {
      setFormData({
        name: apiKey.name,
        permissions: apiKey.permissions,
        rate_limit: apiKey.rate_limit,
        ip_whitelist: apiKey.ip_whitelist,
        is_active: apiKey.is_active,
      })
    }
  }, [apiKey])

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
      <DialogTitle>Edit API Key</DialogTitle>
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
            label="Key Name"
            fullWidth
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            sx={{ mb: 2 }}
          />

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Permissions</InputLabel>
            <Select
              multiple
              value={formData.permissions || []}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  permissions: e.target.value as string[],
                })
              }
              input={<OutlinedInput label="Permissions" />}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {selected.map((value) => (
                    <Chip key={value} label={value} size="small" />
                  ))}
                </Box>
              )}
            >
              {availablePermissions.map((permission) => (
                <MenuItem key={permission} value={permission}>
                  {permission}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            margin="dense"
            label="Rate Limit (requests per hour)"
            type="number"
            fullWidth
            value={formData.rate_limit}
            onChange={(e) =>
              setFormData({
                ...formData,
                rate_limit: parseInt(e.target.value) || 0,
              })
            }
            sx={{ mb: 2 }}
          />

          <TextField
            margin="dense"
            label="IP Whitelist (comma-separated)"
            fullWidth
            placeholder="192.168.1.1, 10.0.0.0/8"
            value={formData.ip_whitelist?.join(', ') || ''}
            onChange={(e) =>
              setFormData({
                ...formData,
                ip_whitelist: e.target.value
                  .split(',')
                  .map((ip) => ip.trim())
                  .filter(Boolean),
              })
            }
            helperText="Leave empty to allow all IPs"
            sx={{ mb: 2 }}
          />

          <FormControlLabel
            control={
              <Switch
                checked={formData.is_active}
                onChange={(e) =>
                  setFormData({ ...formData, is_active: e.target.checked })
                }
              />
            }
            label="Active"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Updating...' : 'Update API Key'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default EditAPIKeyDialog