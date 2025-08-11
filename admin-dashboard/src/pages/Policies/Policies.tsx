import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Chip,
  Alert,
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PlayArrow as TestIcon,
  History as HistoryIcon,
  Code as CodeIcon,
  Visibility as ViewIcon,
  GetApp as ExportIcon
} from '@mui/icons-material';
import { policyService } from '../../services/policyService';
import { PolicyEditor } from '../../components/Policy/PolicyEditor';
import { PolicyTester } from '../../components/Policy/PolicyTester';
import { PolicyVersionHistory } from '../../components/Policy/PolicyVersionHistory';
import { PolicyMarketplace } from '../../components/Policy/PolicyMarketplace';

interface Policy {
  id: string;
  name: string;
  description: string;
  version: string;
  status: 'active' | 'inactive' | 'draft';
  createdAt: string;
  executionCount: number;
  errorCount: number;
  avgExecutionTime: number;
  config: {
    priority: number;
    timeout: number;
    critical: boolean;
    hooks: string[];
  };
  code: string;
}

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
      id={`policy-tabpanel-${index}`}
      aria-labelledby={`policy-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

export const Policies: React.FC = () => {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPolicy, setSelectedPolicy] = useState<Policy | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'create' | 'edit' | 'view'>('create');
  const [tabValue, setTabValue] = useState(0);
  const [testDialogOpen, setTestDialogOpen] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [marketplaceDialogOpen, setMarketplaceDialogOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: '',
    config: {
      priority: 100,
      timeout: 5000,
      critical: false,
      hooks: ['onRequest']
    }
  });

  useEffect(() => {
    loadPolicies();
  }, []);

  const loadPolicies = async () => {
    try {
      setLoading(true);
      const data = await policyService.listPolicies();
      setPolicies(data);
    } catch (err) {
      setError('Failed to load policies');
      console.error('Error loading policies:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePolicy = () => {
    setFormData({
      name: '',
      description: '',
      code: getDefaultPolicyCode(),
      config: {
        priority: 100,
        timeout: 5000,
        critical: false,
        hooks: ['onRequest']
      }
    });
    setDialogMode('create');
    setDialogOpen(true);
  };

  const handleEditPolicy = (policy: Policy) => {
    setSelectedPolicy(policy);
    setFormData({
      name: policy.name,
      description: policy.description,
      code: policy.code,
      config: policy.config
    });
    setDialogMode('edit');
    setDialogOpen(true);
  };

  const handleViewPolicy = (policy: Policy) => {
    setSelectedPolicy(policy);
    setFormData({
      name: policy.name,
      description: policy.description,
      code: policy.code,
      config: policy.config
    });
    setDialogMode('view');
    setDialogOpen(true);
  };

  const handleSavePolicy = async () => {
    try {
      if (dialogMode === 'create') {
        await policyService.createPolicy(formData);
      } else if (dialogMode === 'edit' && selectedPolicy) {
        await policyService.updatePolicy(selectedPolicy.id, formData);
      }
      
      setDialogOpen(false);
      await loadPolicies();
    } catch (err) {
      setError('Failed to save policy');
      console.error('Error saving policy:', err);
    }
  };

  const handleDeletePolicy = async (policyId: string) => {
    if (window.confirm('Are you sure you want to delete this policy?')) {
      try {
        await policyService.deletePolicy(policyId);
        await loadPolicies();
      } catch (err) {
        setError('Failed to delete policy');
        console.error('Error deleting policy:', err);
      }
    }
  };

  const handleToggleStatus = async (policyId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      await policyService.updatePolicyStatus(policyId, newStatus);
      await loadPolicies();
    } catch (err) {
      setError('Failed to update policy status');
      console.error('Error updating policy status:', err);
    }
  };

  const handleTestPolicy = (policy: Policy) => {
    setSelectedPolicy(policy);
    setTestDialogOpen(true);
  };

  const handleViewHistory = (policy: Policy) => {
    setSelectedPolicy(policy);
    setHistoryDialogOpen(true);
  };

  const handleExportPolicy = async (policy: Policy) => {
    try {
      const exportData = {
        name: policy.name,
        description: policy.description,
        code: policy.code,
        config: policy.config,
        version: policy.version,
        exportedAt: new Date().toISOString()
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json'
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `policy-${policy.name}-${policy.version}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to export policy');
      console.error('Error exporting policy:', err);
    }
  };

  const getDefaultPolicyCode = () => {
    return `// Custom Policy Example
// This policy runs during the request lifecycle
// Available context: request, reply, options

module.exports = async function customPolicy(request, reply, options) {
  // Example: Add custom header
  reply.header('X-Custom-Policy', 'active');
  
  // Example: Validate request
  if (request.method === 'POST' && !request.body) {
    return new Response('Request body is required', { status: 400 });
  }
  
  // Example: Log request
  log.info(\`Request to \${request.url} from \${request.ip}\`);
  
  // Continue processing
  return request;
};`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'default';
      case 'draft':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getErrorRate = (policy: Policy) => {
    if (policy.executionCount === 0) return 0;
    return ((policy.errorCount / policy.executionCount) * 100).toFixed(2);
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <Typography>Loading policies...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Custom Policies
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<CodeIcon />}
            onClick={() => setMarketplaceDialogOpen(true)}
            sx={{ mr: 2 }}
          >
            Marketplace
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreatePolicy}
          >
            Create Policy
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Policy Statistics */}
        <Grid item xs={12}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Total Policies
                  </Typography>
                  <Typography variant="h4">
                    {policies.length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Active Policies
                  </Typography>
                  <Typography variant="h4">
                    {policies.filter(p => p.status === 'active').length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Total Executions
                  </Typography>
                  <Typography variant="h4">
                    {policies.reduce((sum, p) => sum + p.executionCount, 0).toLocaleString()}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    Avg Response Time
                  </Typography>
                  <Typography variant="h4">
                    {policies.length > 0 
                      ? Math.round(policies.reduce((sum, p) => sum + p.avgExecutionTime, 0) / policies.length)
                      : 0}ms
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Grid>

        {/* Policies Table */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Version</TableCell>
                      <TableCell>Executions</TableCell>
                      <TableCell>Error Rate</TableCell>
                      <TableCell>Avg Time</TableCell>
                      <TableCell>Created</TableCell>
                      <TableCell>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {policies.map((policy) => (
                      <TableRow key={policy.id}>
                        <TableCell>
                          <Box>
                            <Typography variant="subtitle2">
                              {policy.name}
                            </Typography>
                            <Typography variant="body2" color="textSecondary">
                              {policy.description}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={policy.status}
                            color={getStatusColor(policy.status) as any}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{policy.version}</TableCell>
                        <TableCell>{policy.executionCount.toLocaleString()}</TableCell>
                        <TableCell>{getErrorRate(policy)}%</TableCell>
                        <TableCell>{Math.round(policy.avgExecutionTime)}ms</TableCell>
                        <TableCell>
                          {new Date(policy.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Box display="flex" gap={1}>
                            <IconButton
                              size="small"
                              onClick={() => handleViewPolicy(policy)}
                              title="View Policy"
                            >
                              <ViewIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleEditPolicy(policy)}
                              title="Edit Policy"
                            >
                              <EditIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleTestPolicy(policy)}
                              title="Test Policy"
                            >
                              <TestIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleViewHistory(policy)}
                              title="Version History"
                            >
                              <HistoryIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleExportPolicy(policy)}
                              title="Export Policy"
                            >
                              <ExportIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleDeletePolicy(policy.id)}
                              title="Delete Policy"
                              color="error"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Policy Editor Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          {dialogMode === 'create' ? 'Create Policy' : 
           dialogMode === 'edit' ? 'Edit Policy' : 'View Policy'}
        </DialogTitle>
        <DialogContent>
          <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
            <Tab label="Basic Info" />
            <Tab label="Code Editor" />
            <Tab label="Configuration" />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <Box sx={{ mt: 2 }}>
              <TextField
                fullWidth
                label="Policy Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                margin="normal"
                disabled={dialogMode === 'view'}
              />
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                margin="normal"
                multiline
                rows={3}
                disabled={dialogMode === 'view'}
              />
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <PolicyEditor
              code={formData.code}
              onChange={(code) => setFormData({ ...formData, code })}
              readOnly={dialogMode === 'view'}
            />
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <Box sx={{ mt: 2 }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Priority"
                    type="number"
                    value={formData.config.priority}
                    onChange={(e) => setFormData({
                      ...formData,
                      config: { ...formData.config, priority: parseInt(e.target.value) }
                    })}
                    disabled={dialogMode === 'view'}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Timeout (ms)"
                    type="number"
                    value={formData.config.timeout}
                    onChange={(e) => setFormData({
                      ...formData,
                      config: { ...formData.config, timeout: parseInt(e.target.value) }
                    })}
                    disabled={dialogMode === 'view'}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.config.critical}
                        onChange={(e) => setFormData({
                          ...formData,
                          config: { ...formData.config, critical: e.target.checked }
                        })}
                        disabled={dialogMode === 'view'}
                      />
                    }
                    label="Critical Policy (stops execution on error)"
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Lifecycle Hooks</InputLabel>
                    <Select
                      multiple
                      value={formData.config.hooks}
                      onChange={(e) => setFormData({
                        ...formData,
                        config: { ...formData.config, hooks: e.target.value as string[] }
                      })}
                      disabled={dialogMode === 'view'}
                    >
                      <MenuItem value="onRequest">On Request</MenuItem>
                      <MenuItem value="onResponse">On Response</MenuItem>
                      <MenuItem value="onError">On Error</MenuItem>
                      <MenuItem value="onTimeout">On Timeout</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </Box>
          </TabPanel>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>
            Cancel
          </Button>
          {dialogMode !== 'view' && (
            <Button onClick={handleSavePolicy} variant="contained">
              {dialogMode === 'create' ? 'Create' : 'Update'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Policy Tester Dialog */}
      {selectedPolicy && (
        <PolicyTester
          open={testDialogOpen}
          onClose={() => setTestDialogOpen(false)}
          policy={selectedPolicy}
        />
      )}

      {/* Version History Dialog */}
      {selectedPolicy && (
        <PolicyVersionHistory
          open={historyDialogOpen}
          onClose={() => setHistoryDialogOpen(false)}
          policyId={selectedPolicy.id}
        />
      )}

      {/* Policy Marketplace Dialog */}
      <PolicyMarketplace
        open={marketplaceDialogOpen}
        onClose={() => setMarketplaceDialogOpen(false)}
        onInstall={loadPolicies}
      />
    </Box>
  );
};