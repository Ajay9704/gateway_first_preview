import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Chip,
  Box,
  Typography,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  FormHelperText,
  FormControlLabel,
  Switch
} from '@mui/material';
import { ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import { webhookService } from '../../../services/webhookService';

interface Webhook {
  id: number;
  url: string;
  events: string[];
  is_active: boolean;
  timeout: number;
  description: string;
  failure_count: number;
  last_failure_at: string | null;
}

interface EditWebhookDialogProps {
  open: boolean;
  webhook: Webhook;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
}

export const EditWebhookDialog: React.FC<EditWebhookDialogProps> = ({
  open,
  webhook,
  onClose,
  onSubmit
}) => {
  const [formData, setFormData] = useState({
    url: '',
    events: [] as string[],
    timeout: 10000,
    description: '',
    is_active: true
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const availableEvents = webhookService.getAvailableEvents();
  const eventDescriptions = webhookService.getEventDescriptions();

  useEffect(() => {
    if (webhook) {
      setFormData({
        url: webhook.url,
        events: webhook.events,
        timeout: webhook.timeout,
        description: webhook.description,
        is_active: webhook.is_active
      });
    }
  }, [webhook]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate form
    const newErrors: Record<string, string> = {};
    
    if (!formData.url.trim()) {
      newErrors.url = 'URL is required';
    } else {
      const urlValidation = webhookService.validateWebhookUrl(formData.url);
      if (!urlValidation.valid) {
        newErrors.url = urlValidation.error || 'Invalid URL';
      }
    }
    
    if (formData.events.length === 0) {
      newErrors.events = 'At least one event must be selected';
    }
    
    if (formData.timeout < 1000 || formData.timeout > 30000) {
      newErrors.timeout = 'Timeout must be between 1000ms and 30000ms';
    }

    setErrors(newErrors);
    
    if (Object.keys(newErrors).length > 0) {
      return;
    }

    try {
      setLoading(true);
      await onSubmit(formData);
      setErrors({});
    } catch (error) {
      console.error('Error updating webhook:', error);
      setErrors({ submit: 'Failed to update webhook. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleEventToggle = (event: string) => {
    setFormData(prev => ({
      ...prev,
      events: prev.events.includes(event)
        ? prev.events.filter(e => e !== event)
        : [...prev.events, event]
    }));
  };

  const handleClose = () => {
    if (!loading) {
      setErrors({});
      onClose();
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>Edit Webhook</DialogTitle>
        <DialogContent>
          {errors.submit && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errors.submit}
            </Alert>
          )}

          {webhook.failure_count > 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              This webhook has {webhook.failure_count} recent failures. 
              {webhook.last_failure_at && (
                <> Last failure: {new Date(webhook.last_failure_at).toLocaleString()}</>
              )}
            </Alert>
          )}

          <FormControlLabel
            control={
              <Switch
                checked={formData.is_active}
                onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
              />
            }
            label="Active"
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Webhook URL"
            value={formData.url}
            onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
            error={!!errors.url}
            helperText={errors.url || 'The URL where webhook events will be sent'}
            margin="normal"
            required
          />

          <Box sx={{ mt: 2, mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
              Events to Subscribe *
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Select the events you want to receive notifications for:
            </Typography>
            
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
              {availableEvents.map((event) => (
                <Chip
                  key={event}
                  label={event.replace(/_/g, ' ')}
                  onClick={() => handleEventToggle(event)}
                  color={formData.events.includes(event) ? 'primary' : 'default'}
                  variant={formData.events.includes(event) ? 'filled' : 'outlined'}
                  clickable
                />
              ))}
            </Box>
            
            {errors.events && (
              <FormHelperText error>{errors.events}</FormHelperText>
            )}

            <Accordion sx={{ mt: 2 }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="body2">Event Descriptions</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Box>
                  {availableEvents.map((event) => (
                    <Box key={event} sx={{ mb: 1 }}>
                      <Typography variant="body2" fontWeight="medium">
                        {event.replace(/_/g, ' ')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {eventDescriptions[event]}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </AccordionDetails>
            </Accordion>
          </Box>

          <TextField
            fullWidth
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            margin="normal"
            multiline
            rows={2}
            helperText="Optional description for this webhook"
          />

          <TextField
            fullWidth
            label="Timeout (ms)"
            type="number"
            value={formData.timeout}
            onChange={(e) => setFormData(prev => ({ ...prev, timeout: parseInt(e.target.value) || 10000 }))}
            error={!!errors.timeout}
            helperText={errors.timeout || 'Request timeout in milliseconds (1000-30000)'}
            margin="normal"
            inputProps={{ min: 1000, max: 30000, step: 1000 }}
          />

          <Alert severity="info" sx={{ mt: 2 }}>
            <Typography variant="body2">
              <strong>Note:</strong> The secret key cannot be changed after creation for security reasons. 
              If you need a new secret, please create a new webhook.
            </Typography>
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button 
            type="submit" 
            variant="contained" 
            disabled={loading}
          >
            {loading ? 'Updating...' : 'Update Webhook'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};