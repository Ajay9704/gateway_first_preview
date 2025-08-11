import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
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
  Switch,
  FormControlLabel,
  Alert,
  Tabs,
  Tab,
  Grid
} from '@mui/material';
import {
  Edit as EditIcon,
  Add as AddIcon,
  Publish as PublishIcon,
  Analytics as AnalyticsIcon,
  History as HistoryIcon
} from '@mui/icons-material';
import { Environment, EnvironmentDeployment } from '../../types/environment';
import { environmentService } from '../../services/environmentService';
import EnvironmentPromotionDialog from './EnvironmentPromotionDialog';
import EnvironmentAnalytics from './EnvironmentAnalytics';
import DeploymentHistory from './DeploymentHistory';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`environment-tabpanel-${index}`}
      aria-labelledby={`environment-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const EnvironmentManagement: React.FC = () => {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEnvironment, setSelectedEnvironment] = useState<Environment | null>(null);
  const [tabValue, setTabValue] = useState(0);
  
  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [promotionDialogOpen, setPromotionDialogOpen] = useState(false);
  
  // Form states
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    is_active: true,
    config: {}
  });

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

  const handleCreateEnvironment = async () => {
    try {
      await environmentService.createEnvironment(formData);
      setCreateDialogOpen(false);
      setFormData({ name: '', slug: '', description: '', is_active: true, config: {} });
      loadEnvironments();
    } catch (err) {
      console.error('Error creating environment:', err);
    }
  };

  const handleUpdateEnvironment = async () => {
    if (!selectedEnvironment) return;
    
    try {
      await environmentService.updateEnvironment(selectedEnvironment.id, formData);
      setEditDialogOpen(false);
      setSelectedEnvironment(null);
      loadEnvironments();
    } catch (err) {
      console.error('Error updating environment:', err);
    }
  };

  const openEditDialog = (environment: Environment) => {
    setSelectedEnvironment(environment);
    setFormData({
      name: environment.name,
      slug: environment.slug,
      description: environment.description || '',
      is_active: environment.is_active,
      config: environment.config || {}
    });
    setEditDialogOpen(true);
  };

  const openPromotionDialog = (environment: Environment) => {
    setSelectedEnvironment(environment);
    setPromotionDialogOpen(true);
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

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  if (loading) {
    return <Typography>Loading environments...</Typography>;
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Environment Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateDialogOpen(true)}
        >
          Create Environment
        </Button>
      </Box>

      <Card>
        <CardContent>
          <Tabs value={tabValue} onChange={handleTabChange} aria-label="environment tabs">
            <Tab label="Environments" />
            <Tab label="Analytics" />
            <Tab label="Deployment History" />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Slug</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell>Created</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {environments.map((environment) => (
                    <TableRow key={environment.id}>
                      <TableCell>
                        <Typography variant="subtitle2">{environment.name}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={environment.slug}
                          size="small"
                          color={getEnvironmentColor(environment.slug) as any}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={environment.is_active ? 'Active' : 'Inactive'}
                          size="small"
                          color={environment.is_active ? 'success' : 'default'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {environment.description || 'No description'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(environment.created_at).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box display="flex" gap={1}>
                          <IconButton
                            size="small"
                            onClick={() => openEditDialog(environment)}
                            title="Edit Environment"
                          >
                            <EditIcon />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => openPromotionDialog(environment)}
                            title="Promote Environment"
                          >
                            <PublishIcon />
                          </IconButton>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <EnvironmentAnalytics environments={environments} />
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <DeploymentHistory environments={environments} />
          </TabPanel>
        </CardContent>
      </Card>

      {/* Create Environment Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Environment</DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <TextField
              label="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Slug"
              value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              fullWidth
              required
              helperText="Lowercase letters, numbers, and hyphens only"
            />
            <TextField
              label="Description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              fullWidth
              multiline
              rows={3}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                />
              }
              label="Active"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCreateEnvironment} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Environment Dialog */}
      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Environment</DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} mt={1}>
            <TextField
              label="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              fullWidth
              multiline
              rows={3}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                />
              }
              label="Active"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleUpdateEnvironment} variant="contained">
            Update
          </Button>
        </DialogActions>
      </Dialog>

      {/* Environment Promotion Dialog */}
      {selectedEnvironment && (
        <EnvironmentPromotionDialog
          open={promotionDialogOpen}
          onClose={() => setPromotionDialogOpen(false)}
          sourceEnvironment={selectedEnvironment}
          environments={environments}
          onPromotionComplete={loadEnvironments}
        />
      )}
    </Box>
  );
};

export default EnvironmentManagement;