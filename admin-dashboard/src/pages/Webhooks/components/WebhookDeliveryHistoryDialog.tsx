import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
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
  CircularProgress,
  Alert,
  Pagination,
  Tooltip
} from '@mui/material';
import {
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Refresh as RetryIcon
} from '@mui/icons-material';
import { webhookService, WebhookDelivery } from '../../../services/webhookService';

interface Webhook {
  id: number;
  url: string;
  events: string[];
  description: string;
}

interface WebhookDeliveryHistoryDialogProps {
  open: boolean;
  webhook: Webhook;
  onClose: () => void;
}

export const WebhookDeliveryHistoryDialog: React.FC<WebhookDeliveryHistoryDialogProps> = ({
  open,
  webhook,
  onClose
}) => {
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const pageSize = 20;

  useEffect(() => {
    if (open) {
      loadDeliveries();
    }
  }, [open, statusFilter, page]);

  const loadDeliveries = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params: any = {
        limit: pageSize,
        offset: (page - 1) * pageSize
      };
      
      if (statusFilter) {
        params.status = statusFilter;
      }

      const response = await webhookService.getWebhookDeliveries(webhook.id, params);
      setDeliveries(response.deliveries);
      setTotalCount(response.pagination.total);
      setTotalPages(Math.ceil(response.pagination.total / pageSize));
    } catch (err: any) {
      setError(err.message || 'Failed to load delivery history');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusFilterChange = (status: string) => {
    setStatusFilter(status);
    setPage(1); // Reset to first page when filter changes
  };

  const handlePageChange = (event: React.ChangeEvent<unknown>, newPage: number) => {
    setPage(newPage);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <SuccessIcon color="success" fontSize="small" />;
      case 'failed':
        return <ErrorIcon color="error" fontSize="small" />;
      case 'retry':
        return <RetryIcon color="warning" fontSize="small" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string): 'success' | 'error' | 'warning' | 'default' => {
    switch (status) {
      case 'success':
        return 'success';
      case 'failed':
        return 'error';
      case 'retry':
        return 'warning';
      default:
        return 'default';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const formatResponseTime = (time: number | null) => {
    if (time === null) return 'N/A';
    return `${time}ms`;
  };

  const truncateError = (error: string | null, maxLength: number = 50) => {
    if (!error) return 'N/A';
    if (error.length <= maxLength) return error;
    return error.substring(0, maxLength) + '...';
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Delivery History</Typography>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Status Filter</InputLabel>
            <Select
              value={statusFilter}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
              label="Status Filter"
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="success">Success</MenuItem>
              <MenuItem value="failed">Failed</MenuItem>
              <MenuItem value="retry">Retry</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            URL: {webhook.url}
          </Typography>
          {webhook.description && (
            <Typography variant="body2" color="text.secondary">
              {webhook.description}
            </Typography>
          )}
        </Box>

        {loading && (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {!loading && deliveries.length > 0 && (
          <>
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Status</TableCell>
                    <TableCell>Event</TableCell>
                    <TableCell align="center">Attempt</TableCell>
                    <TableCell align="center">Status Code</TableCell>
                    <TableCell align="center">Response Time</TableCell>
                    <TableCell>Error</TableCell>
                    <TableCell>Timestamp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deliveries.map((delivery) => (
                    <TableRow key={delivery.id}>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {getStatusIcon(delivery.status)}
                          <Chip
                            label={delivery.status}
                            color={getStatusColor(delivery.status)}
                            size="small"
                          />
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip label={delivery.event} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell align="center">
                        {delivery.attempt}
                        {delivery.attempt > 1 && (
                          <Typography variant="caption" display="block" color="text.secondary">
                            (retry)
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">
                        {delivery.status_code || 'N/A'}
                      </TableCell>
                      <TableCell align="center">
                        {formatResponseTime(delivery.response_time)}
                      </TableCell>
                      <TableCell>
                        {delivery.error_message ? (
                          <Tooltip title={delivery.error_message}>
                            <Typography variant="body2" color="error">
                              {truncateError(delivery.error_message)}
                            </Typography>
                          </Tooltip>
                        ) : (
                          'N/A'
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {formatTimestamp(delivery.created_at)}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box display="flex" justifyContent="space-between" alignItems="center" mt={2}>
              <Typography variant="body2" color="text.secondary">
                Showing {deliveries.length} of {totalCount} deliveries
              </Typography>
              {totalPages > 1 && (
                <Pagination
                  count={totalPages}
                  page={page}
                  onChange={handlePageChange}
                  color="primary"
                />
              )}
            </Box>
          </>
        )}

        {!loading && deliveries.length === 0 && (
          <Alert severity="info">
            {statusFilter 
              ? `No ${statusFilter} deliveries found for this webhook.`
              : 'No delivery history found for this webhook. Deliveries will appear here once events are triggered.'
            }
          </Alert>
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>Delivery History Notes:</strong>
          </Typography>
          <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
            <li>Each delivery attempt is logged with its status and response details</li>
            <li>Failed deliveries are automatically retried up to 3 times</li>
            <li>Response times include network latency and endpoint processing time</li>
            <li>History is retained for 90 days by default</li>
          </ul>
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};