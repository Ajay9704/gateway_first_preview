import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  Grid,
  Card,
  CardContent
} from '@mui/material';
import {
  Restore as RestoreIcon,
  Visibility as ViewIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  History as HistoryIcon
} from '@mui/icons-material';
import { policyService, PolicyVersion } from '../../services/policyService';
import { PolicyEditor } from './PolicyEditor';

interface PolicyVersionHistoryProps {
  open: boolean;
  onClose: () => void;
  policyId: string;
}

export const PolicyVersionHistory: React.FC<PolicyVersionHistoryProps> = ({
  open,
  onClose,
  policyId
}) => {
  const [versions, setVersions] = useState<PolicyVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<PolicyVersion | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  useEffect(() => {
    if (open && policyId) {
      loadVersions();
    }
  }, [open, policyId]);

  const loadVersions = async () => {
    try {
      setLoading(true);
      const data = await policyService.getPolicyVersions(policyId);
      setVersions(data);
    } catch (err) {
      setError('Failed to load policy versions');
      console.error('Error loading policy versions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleViewVersion = (version: PolicyVersion) => {
    setSelectedVersion(version);
    setViewDialogOpen(true);
  };

  const handleRestoreVersion = async (version: PolicyVersion) => {
    if (window.confirm(`Are you sure you want to restore version ${version.version}? This will create a new version with the restored code.`)) {
      try {
        await policyService.restorePolicyVersion(policyId, version.version);
        onClose();
        // Parent component should reload policies
      } catch (err) {
        setError('Failed to restore policy version');
        console.error('Error restoring policy version:', err);
      }
    }
  };

  const handleDeleteVersion = async (version: PolicyVersion) => {
    if (window.confirm(`Are you sure you want to delete version ${version.version}? This action cannot be undone.`)) {
      try {
        await policyService.deletePolicyVersion(policyId, version.version);
        await loadVersions();
      } catch (err) {
        setError('Failed to delete policy version');
        console.error('Error deleting policy version:', err);
      }
    }
  };

  const handleDownloadVersion = (version: PolicyVersion) => {
    const exportData = {
      version: version.version,
      code: version.code,
      config: version.config,
      createdAt: version.createdAt,
      createdBy: version.createdBy,
      changeLog: version.changeLog,
      exportedAt: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `policy-version-${version.version}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'default';
      case 'archived':
        return 'warning';
      default:
        return 'default';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
        <DialogContent>
          <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
            <Typography>Loading version history...</Typography>
          </Box>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="xl" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center">
            <HistoryIcon sx={{ mr: 1 }} />
            Policy Version History
          </Box>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {versions.length === 0 ? (
            <Box textAlign="center" py={4}>
              <Typography variant="h6" color="textSecondary">
                No version history available
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Version history will appear here as you make changes to the policy
              </Typography>
            </Box>
          ) : (
            <>
              {/* Version Statistics */}
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} md={3}>
                  <Card>
                    <CardContent>
                      <Typography color="textSecondary" gutterBottom>
                        Total Versions
                      </Typography>
                      <Typography variant="h4">
                        {versions.length}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <Card>
                    <CardContent>
                      <Typography color="textSecondary" gutterBottom>
                        Active Versions
                      </Typography>
                      <Typography variant="h4">
                        {versions.filter(v => v.status === 'active').length}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <Card>
                    <CardContent>
                      <Typography color="textSecondary" gutterBottom>
                        Latest Version
                      </Typography>
                      <Typography variant="h4">
                        {versions[0]?.version || 'N/A'}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <Card>
                    <CardContent>
                      <Typography color="textSecondary" gutterBottom>
                        Total Size
                      </Typography>
                      <Typography variant="h4">
                        {formatFileSize(versions.reduce((sum, v) => sum + v.size, 0))}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>

              {/* Versions Table */}
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Version</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Created By</TableCell>
                      <TableCell>Created At</TableCell>
                      <TableCell>Size</TableCell>
                      <TableCell>Executions</TableCell>
                      <TableCell>Error Rate</TableCell>
                      <TableCell>Change Log</TableCell>
                      <TableCell>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {versions.map((version, index) => (
                      <TableRow key={version.version}>
                        <TableCell>
                          <Box display="flex" alignItems="center">
                            <Typography variant="subtitle2">
                              {version.version}
                            </Typography>
                            {index === 0 && (
                              <Chip
                                label="Latest"
                                size="small"
                                color="primary"
                                sx={{ ml: 1 }}
                              />
                            )}
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={version.status}
                            color={getStatusColor(version.status) as any}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{version.createdBy}</TableCell>
                        <TableCell>
                          {new Date(version.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell>{formatFileSize(version.size)}</TableCell>
                        <TableCell>
                          {version.executionStats?.totalExecutions?.toLocaleString() || '0'}
                        </TableCell>
                        <TableCell>
                          {version.executionStats?.totalExecutions 
                            ? ((version.executionStats.errorCount / version.executionStats.totalExecutions) * 100).toFixed(2) + '%'
                            : '0%'
                          }
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ maxWidth: 200 }}>
                            {version.changeLog || 'No change log'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Box display="flex" gap={1}>
                            <Tooltip title="View Code">
                              <IconButton
                                size="small"
                                onClick={() => handleViewVersion(version)}
                              >
                                <ViewIcon />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Download Version">
                              <IconButton
                                size="small"
                                onClick={() => handleDownloadVersion(version)}
                              >
                                <DownloadIcon />
                              </IconButton>
                            </Tooltip>
                            {version.status !== 'active' && (
                              <Tooltip title="Restore Version">
                                <IconButton
                                  size="small"
                                  onClick={() => handleRestoreVersion(version)}
                                  color="primary"
                                >
                                  <RestoreIcon />
                                </IconButton>
                              </Tooltip>
                            )}
                            {index !== 0 && version.status === 'archived' && (
                              <Tooltip title="Delete Version">
                                <IconButton
                                  size="small"
                                  onClick={() => handleDeleteVersion(version)}
                                  color="error"
                                >
                                  <DeleteIcon />
                                </IconButton>
                              </Tooltip>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Version Code Viewer Dialog */}
      <Dialog
        open={viewDialogOpen}
        onClose={() => setViewDialogOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          View Version: {selectedVersion?.version}
        </DialogTitle>
        <DialogContent>
          {selectedVersion && (
            <Box>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={12} md={6}>
                  <Typography variant="body2" gutterBottom>
                    <strong>Created:</strong> {new Date(selectedVersion.createdAt).toLocaleString()}
                  </Typography>
                  <Typography variant="body2" gutterBottom>
                    <strong>Created By:</strong> {selectedVersion.createdBy}
                  </Typography>
                  <Typography variant="body2" gutterBottom>
                    <strong>Status:</strong> {selectedVersion.status}
                  </Typography>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="body2" gutterBottom>
                    <strong>Size:</strong> {formatFileSize(selectedVersion.size)}
                  </Typography>
                  {selectedVersion.executionStats && (
                    <>
                      <Typography variant="body2" gutterBottom>
                        <strong>Executions:</strong> {selectedVersion.executionStats.totalExecutions.toLocaleString()}
                      </Typography>
                      <Typography variant="body2" gutterBottom>
                        <strong>Avg Time:</strong> {Math.round(selectedVersion.executionStats.avgExecutionTime)}ms
                      </Typography>
                    </>
                  )}
                </Grid>
                {selectedVersion.changeLog && (
                  <Grid item xs={12}>
                    <Typography variant="body2" gutterBottom>
                      <strong>Change Log:</strong>
                    </Typography>
                    <Paper sx={{ p: 2, backgroundColor: '#f5f5f5' }}>
                      <Typography variant="body2">
                        {selectedVersion.changeLog}
                      </Typography>
                    </Paper>
                  </Grid>
                )}
              </Grid>

              <PolicyEditor
                code={selectedVersion.code}
                onChange={() => {}}
                readOnly={true}
                height="500px"
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialogOpen(false)}>
            Close
          </Button>
          {selectedVersion && selectedVersion.status !== 'active' && (
            <Button
              variant="contained"
              startIcon={<RestoreIcon />}
              onClick={() => {
                handleRestoreVersion(selectedVersion);
                setViewDialogOpen(false);
              }}
            >
              Restore This Version
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
};