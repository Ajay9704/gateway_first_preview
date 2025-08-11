import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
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
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Alert,
  Tooltip,
  CircularProgress
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PlayArrow as TestIcon,
  Analytics as AnalyticsIcon,
  History as HistoryIcon
} from '@mui/icons-material';
import { webhookService } from '../../services/webhookService';
import { CreateWebhookDialog } from './components/CreateWebhookDialog';
import { EditWebhookDialog } from './components/EditWebhookDialog';
import { WebhookAnalyticsDialog } from './components/WebhookAnalyticsDialog';
import { WebhookDeliveryHistoryDialog } from './components/WebhookDeliveryHistoryDialog';
import { TestWebhookDialog } from './components/TestWebhookDialog';

interface Webhook {
  id: number;
  url: string;
  events: string[];
  is_active: boolean;
  timeout: number;
  description: string;
  failure_count: number;
  last_failure_at: string | null;
  created_at: string;
  analytics?: {
    total_deliveries: number;
    successful_deliveries: number;
    failed_deliveries: number;
    success_rate: number;
    avg_response_time: number;
  };
}

export const Webhooks: React.FC = () => {
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [analyticsDialogOpen, setAnalyticsDialogOpen] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [testDialogOpen, setTestDialogOpen] = useState(false);
  const [selectedWebhook, setSelectedWebhook] = useState<Webhook | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [includeAnalytics, setIncludeAnalytics] = useState(true);

  useEffect(() => {
    loadWebhooks();
  }, [includeAnalytics]);

  const loadWebhooks = async () => {
    try {
      setLoading(true);
      const data = await webhookService.getWebhooks({ 
        include_analytics: includeAnalytics,
        time_range: '7d'
      });
      setWebhooks(data.webhooks);
      setError(null);
    } catch (err) {
      setError('Failed to load webhooks');
      console.error('Error loading webhooks:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWebhook = async (webhookData: any) => {
    try {
      await webhookService.createWebhook(webhookData);
      setCreateDialogOpen(false);
      loadWebhooks();
    } catch (err) {
      console.error('Error creating webhook:', err);
      throw err;
    }
  };

  const handleEditWebhook = async (id: number, webhookData: any) => {
    try {
      await webhookService.updateWebhook(id, webhookData);
      setEditDialogOpen(false);
      setSelectedWebhook(null);
      loadWebhooks();
    } catch (err) {
      console.error('Error updating webhook:', err);
      throw err;
    }
  };

  const handleDeleteWebhook = async () => {
    if (!selectedWebhook) return;

    try {
      await webhookService.deleteWebhook(selectedWebhook.id);
      setDeleteConfirmOpen(false);
      setSelectedWebhook(null);
      loadWebhooks();
    } catch (err) {
      console.error('Error deleting webhook:', err);
    }
  };

  const handleTestWebhook = async (webhook: Webhook, customPayload?: any) => {
    try {
      const result = await webhookService.testWebhook(webhook.id, customPayload);
      return result;
    } catch (err) {
      console.error('Error testing webhook:', err);
      throw err;
    }
  };

  const getStatusColor = (webhook: Webhook) => {
    if (!webhook.is_active) return 'default';
    if (webhook.failure_count > 5) return 'error';
    if (webhook.failure_count > 0) return 'warning';
    return 'success';
  };

  const getStatusText = (webhook: Webhook) => {
    if (!webhook.is_active) return 'Disabled';
    if (webhook.failure_count > 5) return 'Failing';
    if (webhook.failure_count > 0) return 'Issues';
    return 'Active';
  };

  const formatSuccessRate = (rate: number | undefined) => {
    if (rate === undefined) return 'N/A';
    return `${rate.toFixed(1)}%`;
  };

  const formatResponseTime = (time: number | undefined) => {
    if (time === undefined) return 'N/A';
    return `${Math.round(time)}ms`;
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Webhooks
        </Typography>
        <Box display="flex" gap={2} alignItems="center">
          <FormControlLabel
            control={
              <Switch
                checked={includeAnalytics}
                onChange={(e) => setIncludeAnalytics(e.target.checked)}
              />
            }
            label="Show Analytics"
          />
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            Create Webhook
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card>
        <CardContent>
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>URL</TableCell>
                  <TableCell>Events</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Description</TableCell>
                  {includeAnalytics && (
                    <>
                      <TableCell align="center">Success Rate</TableCell>
                      <TableCell align="center">Avg Response</TableCell>
                      <TableCell align="center">Total Deliveries</TableCell>
                    </>
                  )}
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {webhooks.map((webhook) => (
                  <TableRow key={webhook.id}>
                    <TableCell>
                      <Typography variant="body2" noWrap style={{ maxWidth: 200 }}>
                        {webhook.url}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box display="flex" flexWrap="wrap" gap={0.5}>
                        {webhook.events.slice(0, 2).map((event) => (
                          <Chip key={event} label={event} size="small" />
                        ))}
                        {webhook.events.length > 2 && (
                          <Chip 
                            label={`+${webhook.events.length - 2} more`} 
                            size="small" 
                            variant="outlined" 
                          />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={getStatusText(webhook)}
                        color={getStatusColor(webhook)}
                        size="small"
                      />
                      {webhook.failure_count > 0 && (
                        <Typography variant="caption" display="block" color="text.secondary">
                          {webhook.failure_count} failures
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" noWrap style={{ maxWidth: 150 }}>
                        {webhook.description || 'No description'}
                      </Typography>
                    </TableCell>
                    {includeAnalytics && (
                      <>
                        <TableCell align="center">
                          {formatSuccessRate(webhook.analytics?.success_rate)}
                        </TableCell>
                        <TableCell align="center">
                          {formatResponseTime(webhook.analytics?.avg_response_time)}
                        </TableCell>
                        <TableCell align="center">
                          {webhook.analytics?.total_deliveries || 0}
                        </TableCell>
                      </>
                    )}
                    <TableCell align="center">
                      <Box display="flex" justifyContent="center" gap={1}>
                        <Tooltip title="Test Webhook">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setSelectedWebhook(webhook);
                              setTestDialogOpen(true);
                            }}
                          >
                            <TestIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="View Analytics">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setSelectedWebhook(webhook);
                              setAnalyticsDialogOpen(true);
                            }}
                          >
                            <AnalyticsIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delivery History">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setSelectedWebhook(webhook);
                              setHistoryDialogOpen(true);
                            }}
                          >
                            <HistoryIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setSelectedWebhook(webhook);
                              setEditDialogOpen(true);
                            }}
                          >
                            <EditIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => {
                              setSelectedWebhook(webhook);
                              setDeleteConfirmOpen(true);
                            }}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {webhooks.length === 0 && (
            <Box textAlign="center" py={4}>
              <Typography variant="body1" color="text.secondary">
                No webhooks configured. Create your first webhook to get started.
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Webhook Dialog */}
      <CreateWebhookDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSubmit={handleCreateWebhook}
      />

      {/* Edit Webhook Dialog */}
      {selectedWebhook && (
        <EditWebhookDialog
          open={editDialogOpen}
          webhook={selectedWebhook}
          onClose={() => {
            setEditDialogOpen(false);
            setSelectedWebhook(null);
          }}
          onSubmit={(data) => handleEditWebhook(selectedWebhook.id, data)}
        />
      )}

      {/* Test Webhook Dialog */}
      {selectedWebhook && (
        <TestWebhookDialog
          open={testDialogOpen}
          webhook={selectedWebhook}
          onClose={() => {
            setTestDialogOpen(false);
            setSelectedWebhook(null);
          }}
          onTest={handleTestWebhook}
        />
      )}

      {/* Analytics Dialog */}
      {selectedWebhook && (
        <WebhookAnalyticsDialog
          open={analyticsDialogOpen}
          webhook={selectedWebhook}
          onClose={() => {
            setAnalyticsDialogOpen(false);
            setSelectedWebhook(null);
          }}
        />
      )}

      {/* Delivery History Dialog */}
      {selectedWebhook && (
        <WebhookDeliveryHistoryDialog
          open={historyDialogOpen}
          webhook={selectedWebhook}
          onClose={() => {
            setHistoryDialogOpen(false);
            setSelectedWebhook(null);
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
        <DialogTitle>Delete Webhook</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete this webhook? This action cannot be undone.
          </Typography>
          {selectedWebhook && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              URL: {selectedWebhook.url}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
          <Button onClick={handleDeleteWebhook} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};