import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Box,
  Typography,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  FormHelperText
} from '@mui/material';
import { ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import { webhookService } from '../../../services/webhookService';

interface CreateWebhookDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
}

export const CreateWebhookDialog: React.FC<CreateWebhookDialogProps> = ({
  open,
  onClose,
  onSubmit
}) => {
  const [formData, setFormData] = useState({
    url: '',
    events: [] as string[],
    secret: '',
    timeout: 10000,
    description: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const availableEvents = webhookService.getAvailableEvents();
  const eventDescriptions = webhookService.getEventDescriptions();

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
      
      const submitData = {
        ...formData,
        secret: formData.secret.trim() || undefined
      };
      
      await onSubmit(submitData);
      
      // Reset form
      setFormData({
        url: '',
        events: [],
        secret: '',
        timeout: 10000,
        description: ''
      });
      setErrors({});
    } catch (error) {
      console.error('Error creating webhook:', error);
      setErrors({ submit: 'Failed to create webhook. Please try again.' });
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
      setFormData({
        url: '',
        events: [],
        secret: '',
        timeout: 10000,
        description: ''
      });
      setErrors({});
      onClose();
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>Create New Webhook</DialogTitle>
        <DialogContent>
          {errors.submit && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errors.submit}
            </Alert>
          )}

          <TextField
            fullWidth
            label="Webhook URL"
            value={formData.url}
            onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
            error={!!errors.url}
            helperText={errors.url || 'The URL where webhook events will be sent'}
            margin="normal"
            required
            placeholder="https://your-domain.com/webhook"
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
            placeholder="Webhook for user registration notifications"
          />

          <Accordion sx={{ mt: 2 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="body2">Advanced Settings</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <TextField
                fullWidth
                label="Secret Key"
                value={formData.secret}
                onChange={(e) => setFormData(prev => ({ ...prev, secret: e.target.value }))}
                margin="normal"
                helperText="Optional secret key for webhook signature verification. Leave empty to auto-generate."
                placeholder="your-secret-key"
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
            </AccordionDetails>
          </Accordion>

          <Alert severity="info" sx={{ mt: 2 }}>
            <Typography variant="body2">
              <strong>Note:</strong> Webhooks will be sent with a signature header for verification. 
              Make sure your endpoint can handle POST requests and verify the signature if a secret is provided.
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
            {loading ? 'Creating...' : 'Create Webhook'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};