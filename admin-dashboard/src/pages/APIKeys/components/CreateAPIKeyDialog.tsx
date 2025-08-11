import React, { useState } from 'react'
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
  Typography,
  IconButton,
} from '@mui/material'
import { ContentCopy as CopyIcon } from '@mui/icons-material'
import { useMutation } from '@tanstack/react-query'
import { apiKeyService, CreateAPIKeyRequest } from '../../../services/apiKeyService'

interface CreateAPIKeyDialogProps {
  open: boolean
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

const CreateAPIKeyDialog: React.FC<CreateAPIKeyDialogProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<CreateAPIKeyRequest>({
    name: '',
    permissions: [],
    rate_limit: 1000,
    ip_whitelist: [],
  })
  const [createdKey, setCreatedKey] = useState<string | null>(null)
  const [error, setError] = useState('')

  const createMutation = useMutation({
    mutationFn: apiKeyService.createAPIKey,
    onSuccess: (data) => {
      setCreatedKey(data.key)
      setError('')
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to create API key')
    },
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await createMutation.mutateAsync(formData)
  }

  const handleClose = () => {
    setFormData({
      name: '',
      permissions: [],
      rate_limit: 1000,
      ip_whitelist: [],
    })
    setCreatedKey(null)
    setError('')
    onClose()
  }

  const handleFinish = () => {
    onSuccess()
    handleClose()
  }

  const copyToClipboard = () => {
    if (createdKey) {
      navigator.clipboard.writeText(createdKey)
    }
  }

  if (createdKey) {
    return (
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>API Key Created Successfully</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Please copy and save this API key now. You won't be able to see it again.
          </Alert>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <TextField
              fullWidth
              label="API Key"
              value={createdKey}
              InputProps={{
                readOnly: true,
                style: { fontFamily: 'monospace' },
              }}
            />
            <IconButton onClick={copyToClipboard}>
              <CopyIcon />
            </IconButton>
          </Box>
          <Typography variant="body2" color="text.secondary">
            Key Name: {formData.name}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleFinish} variant="contained">
            Done
          </Button>
        </DialogActions>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create New API Key</DialogTitle>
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
              value={formData.permissions}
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
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? 'Creating...' : 'Create API Key'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default CreateAPIKeyDialog