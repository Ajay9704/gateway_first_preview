import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button
} from '@mui/material';
import {
  Visibility as ViewIcon,
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Schedule as PendingIcon
} from '@mui/icons-material';
import { Environment, EnvironmentDeployment } from '../../types/environment';
import { environmentService } from '../../services/environmentService';

interface DeploymentHistoryProps {
  environments: Environment[];
}

const DeploymentHistory: React.FC<DeploymentHistoryProps> = ({ environments }) => {
  const [selectedEnvironment, setSelectedEnvironment] = useState<number | ''>('');
  const [deployments, setDeployments] = useState<EnvironmentDeployment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailsDialog, setDetailsDialog] = useState<{
    open: boolean;
    deployment: EnvironmentDeployment | null;
  }>({ open: false, deployment: null });

  useEffect(() => {
    if (selectedEnvironment) {
      loadDeploymentHistory();
    }
  }, [selectedEnvironment]);

  const loadDeploymentHistory = async () => {
    if (!selectedEnvironment) return;

    try {
      setLoading(true);
      setError(null);
      
      const data = await environmentService.getDeploymentHistory(Number(selectedEnvironment));
      setDeployments(data.deployments);
    } catch (err) {
      setError('Failed to load deployment history');
      console.error('Error loading deployment history:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <SuccessIcon color="success" />;
      case 'failed':
        return <ErrorIcon color="error" />;
      case 'in_progress':
        return <PendingIcon color="warning" />;
      default:
        return <PendingIcon color="disabled" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'success';
      case 'failed':
        return 'error';
      case 'in_progress':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getDeploymentTypeColor = (type: string) => {
    switch (type) {
      case 'promotion':
        return 'primary';
      case 'rollback':
        return 'warning';
      case 'sync':
        return 'info';
      default:
        return 'default';
    }
  };

  const openDetailsDialog = (deployment: EnvironmentDeployment) => {
    setDetailsDialog({ open: true, deployment });
  };

  const closeDetailsDialog = () => {
    setDetailsDialog({ open: false, deployment: null });
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">Deployment History</Typography>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Environment</InputLabel>
          <Select
            value={selectedEnvironment}
            label="Environment"
            onChange={(e) => setSelectedEnvironment(e.target.value as number)}
          >
            {environments.map((env) => (
              <MenuItem key={env.id} value={env.id}>
                {env.name} ({env.slug})
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!selectedEnvironment ? (
        <Alert severity="info">
          Please select an environment to view deployment history.
        </Alert>
      ) : (
        <Card>
          <CardContent>
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Status</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Source</TableCell>
                    <TableCell>Target</TableCell>
                    <TableCell>Deployed By</TableCell>
                    <TableCell>Deployed At</TableCell>
                    <TableCell>Created At</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deployments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center">
                        <Typography color="text.secondary">
                          No deployment history found
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    deployments.map((deployment) => (
                      <TableRow key={deployment.id}>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={1}>
                            {getStatusIcon(deployment.status)}
                            <Chip
                              label={deployment.status}
                              size="small"
                              color={getStatusColor(deployment.status) as any}
                              variant="outlined"
                            />
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={deployment.deployment_type}
                            size="small"
                            color={getDeploymentTypeColor(deployment.deployment_type) as any}
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {deployment.source_env_name}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {deployment.target_env_name}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {deployment.deployed_by_name || 'System'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" color="text.secondary">
                            {deployment.deployed_at 
                              ? new Date(deployment.deployed_at).toLocaleString()
                              : 'Not deployed'
                            }
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" color="text.secondary">
                            {new Date(deployment.created_at).toLocaleString()}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Tooltip title="View Details">
                            <IconButton
                              size="small"
                              onClick={() => openDetailsDialog(deployment)}
                            >
                              <ViewIcon />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}

      {/* Deployment Details Dialog */}
      <Dialog
        open={detailsDialog.open}
        onClose={closeDetailsDialog}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Deployment Details
        </DialogTitle>
        <DialogContent>
          {detailsDialog.deployment && (
            <Box display="flex" flexDirection="column" gap={2}>
              <Box display="flex" gap={2}>
                <Typography variant="subtitle2">Status:</Typography>
                <Chip
                  label={detailsDialog.deployment.status}
                  size="small"
                  color={getStatusColor(detailsDialog.deployment.status) as any}
                  variant="outlined"
                />
              </Box>
              
              <Box display="flex" gap={2}>
                <Typography variant="subtitle2">Type:</Typography>
                <Chip
                  label={detailsDialog.deployment.deployment_type}
                  size="small"
                  color={getDeploymentTypeColor(detailsDialog.deployment.deployment_type) as any}
                  variant="outlined"
                />
              </Box>

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Configuration Snapshot:
                </Typography>
                <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <pre style={{ fontSize: '12px', overflow: 'auto', maxHeight: '200px' }}>
                    {JSON.stringify(detailsDialog.deployment.config_snapshot, null, 2)}
                  </pre>
                </Paper>
              </Box>

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Routes Snapshot:
                </Typography>
                <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <pre style={{ fontSize: '12px', overflow: 'auto', maxHeight: '200px' }}>
                    {JSON.stringify(detailsDialog.deployment.routes_snapshot, null, 2)}
                  </pre>
                </Paper>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDetailsDialog}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DeploymentHistory;