import React, { useState, useEffect } from 'react';
import {
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Box,
  Typography,
  Alert,
  CircularProgress
} from '@mui/material';
import { Environment } from '../../types/environment';
import { environmentService } from '../../services/environmentService';

interface EnvironmentSwitcherProps {
  currentEnvironment?: Environment;
  onEnvironmentChange: (environment: Environment) => void;
  disabled?: boolean;
}

const EnvironmentSwitcher: React.FC<EnvironmentSwitcherProps> = ({
  currentEnvironment,
  onEnvironmentChange,
  disabled = false
}) => {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEnvironments();
  }, []);

  const loadEnvironments = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await environmentService.getEnvironments();
      setEnvironments(data.environments);
    } catch (err) {
      setError('Failed to load environments');
      console.error('Error loading environments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEnvironmentChange = (environmentId: number) => {
    const environment = environments.find(env => env.id === environmentId);
    if (environment) {
      onEnvironmentChange(environment);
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

  if (loading) {
    return (
      <Box display="flex" alignItems="center" gap={1}>
        <CircularProgress size={20} />
        <Typography variant="body2">Loading environments...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  return (
    <Box display="flex" alignItems="center" gap={2}>
      <FormControl size="small" sx={{ minWidth: 150 }}>
        <InputLabel>Environment</InputLabel>
        <Select
          value={currentEnvironment?.id || ''}
          label="Environment"
          onChange={(e) => handleEnvironmentChange(Number(e.target.value))}
          disabled={disabled}
        >
          {environments.map((env) => (
            <MenuItem key={env.id} value={env.id}>
              <Box display="flex" alignItems="center" gap={1}>
                <Chip
                  label={env.slug}
                  size="small"
                  color={getEnvironmentColor(env.slug) as any}
                  variant="outlined"
                />
                <Typography variant="body2">{env.name}</Typography>
              </Box>
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {currentEnvironment && (
        <Box display="flex" alignItems="center" gap={1}>
          <Typography variant="body2" color="text.secondary">
            Current:
          </Typography>
          <Chip
            label={currentEnvironment.slug}
            size="small"
            color={getEnvironmentColor(currentEnvironment.slug) as any}
            variant="filled"
          />
        </Box>
      )}
    </Box>
  );
};

export default EnvironmentSwitcher;