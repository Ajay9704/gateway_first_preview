import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Switch,
  Box,
  Typography,
  Alert,
  Chip,
  CircularProgress
} from '@mui/material';
import { Environment } from '../../types/environment';
import { environmentService } from '../../services/environmentService';

interface EnvironmentPromotionDialogProps {
  open: boolean;
  onClose: () => void;
  sourceEnvironment: Environment;
  environments: Environment[];
  onPromotionComplete: () => void;
}

const EnvironmentPromotionDialog: React.FC<EnvironmentPromotionDialogProps> = ({
  open,
  onClose,
  sourceEnvironment,
  environments,
  onPromotionComplete
}) => {
  const [targetEnvironmentId, setTargetEnvironmentId] = useState<number | ''>('');
  const [includeRoutes, setIncludeRoutes] = useState(true);
  const [replaceRoutes, setReplaceRoutes] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableTargets = environments.filter(env => env.id !== sourceEnvironment.id);

  const handlePromotion = async () => {
    if (!targetEnvironmentId) return;

    try {
      setLoading(true);
      setError(null);

      await environmentService.promoteEnvironment(sourceEnvironment.id, Number(targetEnvironmentId), {
        includeRoutes,
        replaceRoutes
      });

      onPromotionComplete();
      onClose();
      resetForm();
    } catch (err) {
      setError('Failed to promote environment');
      console.error('Error promoting environment:', err);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTargetEnvironmentId('');
    setIncludeRoutes(true);
    setReplaceRoutes(false);
    setError(null);
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
      resetForm();
    }
  };

  const getEnvironmentColor = (slug: string) => {
    switch (slug) {
      case 'development':
        return 'info';
      case 'staging':
        return 'warning';
      case 'production':
        return 'error';
      default:
        return 'default';
    }
  };

  const targetEnvironment = environments.find(env => env.id === targetEnvironmentId);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={2}>
          <Typography variant="h6">Promote Environment</Typography>
          <Chip
            label={sourceEnvironment.slug}
            size="small"
            color={getEnvironmentColor(sourceEnvironment.slug) as any}
            variant="outlined"
          />
        </Box>
      </DialogTitle>
      
      <DialogContent>
        <Box display="flex" flexDirection="column" gap={3} mt={1}>
          {error && (
            <Alert severity="error">{error}</Alert>
          )}

          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Promote configuration and routes from <strong>{sourceEnvironment.name}</strong> to:
            </Typography>
            
            <FormControl fullWidth>
              <InputLabel>Target Environment</InputLabel>
              <Select
                value={targetEnvironmentId}
                label="Target Environment"
                onChange={(e) => setTargetEnvironmentId(e.target.value as number)}
                disabled={loading}
              >
                {availableTargets.map((env) => (
                  <MenuItem key={env.id} value={env.id}>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Chip
                        label={env.slug}
                        size="small"
                        color={getEnvironmentColor(env.slug) as any}
                        variant="outlined"
                      />
                      <Typography>{env.name}</Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Promotion Options
            </Typography>
            
            <Box display="flex" flexDirection="column" gap={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={includeRoutes}
                    onChange={(e) => setIncludeRoutes(e.target.checked)}
                    disabled={loading}
                  />
                }
                label="Include Routes"
              />
              
              {includeRoutes && (
                <FormControlLabel
                  control={
                    <Switch
                      checked={replaceRoutes}
                      onChange={(e) => setReplaceRoutes(e.target.checked)}
                      disabled={loading}
                    />
                  }
                  label="Replace Existing Routes"
                />
              )}
            </Box>
            
            <Typography variant="caption" color="text.secondary">
              {replaceRoutes 
                ? 'All existing routes in the target environment will be replaced'
                : 'Routes will be merged with existing routes in the target environment'
              }
            </Typography>
          </Box>

          {targetEnvironment && (
            <Alert severity="warning">
              <Typography variant="body2">
                <strong>Warning:</strong> This action will modify the configuration in{' '}
                <strong>{targetEnvironment.name}</strong>. Make sure you have a backup if needed.
              </Typography>
            </Alert>
          )}
        </Box>
      </DialogContent>
      
      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handlePromotion}
          variant="contained"
          disabled={!targetEnvironmentId || loading}
          startIcon={loading ? <CircularProgress size={20} /> : null}
        >
          {loading ? 'Promoting...' : 'Promote'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EnvironmentPromotionDialog;