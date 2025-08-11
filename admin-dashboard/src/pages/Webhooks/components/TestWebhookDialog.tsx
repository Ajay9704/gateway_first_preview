import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Alert,
  Box,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  CircularProgress
} from '@mui/material';
import { 
  ExpandMore as ExpandMoreIcon,
  CheckCircle as SuccessIcon,
  Error as ErrorIcon
} from '@mui/icons-material';
import { webhookService, TestWebhookResponse } from '../../../services/webhookService';

interface Webhook {
  id: number;
  url: string;
  events: string[];
  is_active: boolean;
  timeout: number;
  description: string;
}

interface TestWebhookDialogProps {
  open: boolean;
  webhook: Webhook;
  onClose: () => void;
  onTest: (webhook: Webhook, customPayload?: any) => Promise<TestWebhookResponse>;
}

export const TestWebhookDialog: React.FC<TestWebhookDialogProps> = ({
  open,
  webhook,
  onClose,
  onTest
}) => {
  const [selectedEvent, setSelectedEvent] = useState('');
  const [customPayload, setCustomPayload] = useState('');
  const [useCustomPayload, setUseCustomPayload] = useState(false);
  const [testResult, setTestResult] = useState<TestWebhookResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEventChange = (event: string) => {
    setSelectedEvent(event);
    if (!useCustomPayload) {
      const samplePayload = webhookService.generateSamplePayload(event);
      setCustomPayload(JSON.stringify(samplePayload, null, 2));
    }
  };

  const handleTest = async () => {
    try {
      setLoading(true);
      setError(null);
      setTestResult(null);

      let payload = null;
      if (customPayload.trim()) {
        try {
          payload = JSON.parse(customPayload);
        } catch (parseError) {
          setError('Invalid JSON payload');
          return;
        }
      }

      const result = await onTest(webhook, payload);
      setTestResult(result);
    } catch (err: any) {
      setError(err.message || 'Failed to test webhook');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setSelectedEvent('');
    setCustomPayload('');
    setUseCustomPayload(false);
    setTestResult(null);
    setError(null);
    onClose();
  };

  const generateSamplePayload = () => {
    if (selectedEvent) {
      const samplePayload = webhookService.generateSamplePayload(selectedEvent);
      setCustomPayload(JSON.stringify(samplePayload, null, 2));
    }
  };

  React.useEffect(() => {
    if (webhook.events.length > 0 && !selectedEvent) {
      const firstEvent = webhook.events[0];
      setSelectedEvent(firstEvent);
      const samplePayload = webhookService.generateSamplePayload(firstEvent);
      setCustomPayload(JSON.stringify(samplePayload, null, 2));
    }
  }, [webhook.events, selectedEvent]);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Test Webhook</DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            URL: {webhook.url}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
            {webhook.events.map((event) => (
              <Chip key={event} label={event} size="small" />
            ))}
          </Box>
        </Box>

        {!webhook.is_active && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This webhook is currently disabled. The test will still be sent.
          </Alert>
        )}

        <FormControl fullWidth sx={{ mb: 2 }}>
          <InputLabel>Event Type</InputLabel>
          <Select
            value={selectedEvent}
            onChange={(e) => handleEventChange(e.target.value)}
            label="Event Type"
          >
            {webhook.events.map((event) => (
              <MenuItem key={event} value={event}>
                {event.replace(/_/g, ' ')}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Accordion expanded={true}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="subtitle2">Test Payload</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ mb: 2 }}>
              <Button
                size="small"
                onClick={generateSamplePayload}
                disabled={!selectedEvent}
                sx={{ mb: 1 }}
              >
                Generate Sample Payload
              </Button>
            </Box>
            
            <TextField
              fullWidth
              multiline
              rows={12}
              value={customPayload}
              onChange={(e) => setCustomPayload(e.target.value)}
              label="JSON Payload"
              variant="outlined"
              helperText="Edit the payload or use the generated sample"
              sx={{ fontFamily: 'monospace' }}
            />
          </AccordionDetails>
        </Accordion>

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        {testResult && (
          <Alert 
            severity={testResult.success ? 'success' : 'error'} 
            sx={{ mt: 2 }}
            icon={testResult.success ? <SuccessIcon /> : <ErrorIcon />}
          >
            <Typography variant="subtitle2">
              {testResult.message}
            </Typography>
            <Box sx={{ mt: 1 }}>
              {testResult.status && (
                <Typography variant="body2">
                  Status Code: {testResult.status}
                </Typography>
              )}
              {testResult.response_time && (
                <Typography variant="body2">
                  Response Time: {testResult.response_time}ms
                </Typography>
              )}
              {testResult.error && (
                <Typography variant="body2" color="error">
                  Error: {testResult.error}
                </Typography>
              )}
            </Box>
          </Alert>
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>Testing Notes:</strong>
          </Typography>
          <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
            <li>The test will send a POST request to your webhook URL</li>
            <li>Headers will include webhook signature and event type</li>
            <li>Your endpoint should respond with a 2xx status code</li>
            <li>Timeout is set to {webhook.timeout}ms</li>
          </ul>
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Close
        </Button>
        <Button 
          onClick={handleTest} 
          variant="contained" 
          disabled={loading || !selectedEvent}
          startIcon={loading ? <CircularProgress size={16} /> : null}
        >
          {loading ? 'Testing...' : 'Send Test'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};