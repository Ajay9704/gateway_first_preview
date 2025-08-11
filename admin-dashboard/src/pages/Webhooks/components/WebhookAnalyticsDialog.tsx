import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Card,
  CardContent,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Chip
} from '@mui/material';
import {
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Schedule as TimeIcon,
  Send as DeliveryIcon
} from '@mui/icons-material';
import { webhookService } from '../../../services/webhookService';

interface Webhook {
  id: number;
  url: string;
  events: string[];
  is_active: boolean;
  description: string;
}

interface WebhookAnalyticsDialogProps {
  open: boolean;
  webhook: Webhook;
  onClose: () => void;
}

interface Analytics {
  total_deliveries: number;
  successful_deliveries: number;
  failed_deliveries: number;
  avg_response_time: number;
  last_delivery_at: string | null;
  success_rate: number;
}

export const WebhookAnalyticsDialog: React.FC<WebhookAnalyticsDialogProps> = ({
  open,
  webhook,
  onClose
}) => {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<string>('7d');

  const timeRangeOptions = [
    { value: '1h', label: 'Last Hour' },
    { value: '24h', label: 'Last 24 Hours' },
    { value: '7d', label: 'Last 7 Days' },
    { value: '30d', label: 'Last 30 Days' },
    { value: '90d', label: 'Last 90 Days' }
  ];

  useEffect(() => {
    if (open) {
      loadAnalytics();
    }
  }, [open, timeRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await webhookService.getWebhookAnalytics(webhook.id, {
        time_range: timeRange as any
      });
      setAnalytics(response.analytics);
    } catch (err: any) {
      setError(err.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const formatLastDelivery = (timestamp: string | null) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const getSuccessRateColor = (rate: number) => {
    if (rate >= 95) return 'success';
    if (rate >= 80) return 'warning';
    return 'error';
  };

  const MetricCard: React.FC<{
    title: string;
    value: string | number;
    icon: React.ReactNode;
    color?: 'primary' | 'success' | 'warning' | 'error';
    subtitle?: string;
  }> = ({ title, value, icon, color = 'primary', subtitle }) => (
    <Card>
      <CardContent>
        <Box display="flex" alignItems="center" mb={1}>
          <Box color={`${color}.main`} mr={1}>
            {icon}
          </Box>
          <Typography variant="h6" component="div">
            {value}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary">
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Card>
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Webhook Analytics</Typography>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Time Range</InputLabel>
            <Select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              label="Time Range"
            >
              {timeRangeOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            URL: {webhook.url}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 2 }}>
            {webhook.events.map((event) => (
              <Chip key={event} label={event} size="small" />
            ))}
          </Box>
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

        {analytics && !loading && (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <MetricCard
                title="Total Deliveries"
                value={analytics.total_deliveries.toLocaleString()}
                icon={<DeliveryIcon />}
                color="primary"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <MetricCard
                title="Successful"
                value={analytics.successful_deliveries.toLocaleString()}
                icon={<SuccessIcon />}
                color="success"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <MetricCard
                title="Failed"
                value={analytics.failed_deliveries.toLocaleString()}
                icon={<ErrorIcon />}
                color="error"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <MetricCard
                title="Success Rate"
                value={`${analytics.success_rate.toFixed(1)}%`}
                icon={<CheckCircle />}
                color={getSuccessRateColor(analytics.success_rate)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <MetricCard
                title="Average Response Time"
                value={webhookService.formatResponseTime(analytics.avg_response_time)}
                icon={<TimeIcon />}
                color="primary"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <MetricCard
                title="Last Delivery"
                value={formatLastDelivery(analytics.last_delivery_at)}
                icon={<DeliveryIcon />}
                color="primary"
              />
            </Grid>
          </Grid>
        )}

        {analytics && analytics.total_deliveries === 0 && !loading && (
          <Alert severity="info">
            No webhook deliveries found for the selected time range. 
            Try selecting a longer time range or trigger some events to see analytics.
          </Alert>
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>Analytics Notes:</strong>
          </Typography>
          <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
            <li>Success rate is calculated based on HTTP 2xx responses</li>
            <li>Response time includes network latency and processing time</li>
            <li>Failed deliveries include timeouts and HTTP errors</li>
            <li>Analytics are updated in real-time as webhooks are delivered</li>
          </ul>
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};