import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  TextField,
  Typography,
  Paper,
  Tabs,
  Tab,
  Alert,
  Chip,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  PlayArrow as RunIcon,
  ExpandMore as ExpandMoreIcon,
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Warning as WarningIcon
} from '@mui/icons-material';
import { policyService } from '../../services/policyService';

interface PolicyTesterProps {
  open: boolean;
  onClose: () => void;
  policy: {
    id: string;
    name: string;
    code: string;
    config: any;
  };
}

interface TestResult {
  success: boolean;
  executionTime: number;
  result?: any;
  error?: string;
  logs: Array<{
    level: 'info' | 'warn' | 'error';
    message: string;
    timestamp: string;
  }>;
  response?: {
    status: number;
    headers: Record<string, string>;
    body: any;
  };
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
      id={`test-tabpanel-${index}`}
      aria-labelledby={`test-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

export const PolicyTester: React.FC<PolicyTesterProps> = ({
  open,
  onClose,
  policy
}) => {
  const [tabValue, setTabValue] = useState(0);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [testScenarios, setTestScenarios] = useState([
    {
      name: 'Basic GET Request',
      request: {
        method: 'GET',
        url: '/api/test',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'PolicyTester/1.0'
        },
        body: ''
      }
    },
    {
      name: 'POST with JSON Body',
      request: {
        method: 'POST',
        url: '/api/users',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token'
        },
        body: JSON.stringify({
          name: 'Test User',
          email: 'test@example.com'
        }, null, 2)
      }
    },
    {
      name: 'Unauthorized Request',
      request: {
        method: 'GET',
        url: '/api/protected',
        headers: {
          'Content-Type': 'application/json'
        },
        body: ''
      }
    }
  ]);
  
  const [selectedScenario, setSelectedScenario] = useState(0);
  const [customRequest, setCustomRequest] = useState({
    method: 'GET',
    url: '/api/test',
    headers: {
      'Content-Type': 'application/json'
    },
    body: ''
  });

  const runTest = async (useCustomRequest = false) => {
    setLoading(true);
    setTestResult(null);

    try {
      const testRequest = useCustomRequest 
        ? customRequest 
        : testScenarios[selectedScenario].request;

      const result = await policyService.testPolicy(policy.id, {
        request: testRequest,
        context: {
          timestamp: Date.now(),
          requestId: `test-${Date.now()}`,
          ip: '127.0.0.1'
        }
      });

      setTestResult(result);
    } catch (error) {
      setTestResult({
        success: false,
        executionTime: 0,
        error: error instanceof Error ? error.message : 'Unknown error',
        logs: [{
          level: 'error',
          message: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString()
        }]
      });
    } finally {
      setLoading(false);
    }
  };

  const formatJSON = (obj: any) => {
    try {
      return JSON.stringify(obj, null, 2);
    } catch {
      return String(obj);
    }
  };

  const parseHeaders = (headersString: string) => {
    const headers: Record<string, string> = {};
    headersString.split('\n').forEach(line => {
      const [key, ...valueParts] = line.split(':');
      if (key && valueParts.length > 0) {
        headers[key.trim()] = valueParts.join(':').trim();
      }
    });
    return headers;
  };

  const headersToString = (headers: Record<string, string>) => {
    return Object.entries(headers)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n');
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        Test Policy: {policy.name}
      </DialogTitle>
      <DialogContent>
        <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
          <Tab label="Test Scenarios" />
          <Tab label="Custom Request" />
          <Tab label="Test Results" />
        </Tabs>

        <TabPanel value={tabValue} index={0}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom>
              Predefined Test Scenarios
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              Select a test scenario to run against your policy.
            </Typography>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Test Scenario</InputLabel>
              <Select
                value={selectedScenario}
                onChange={(e) => setSelectedScenario(e.target.value as number)}
              >
                {testScenarios.map((scenario, index) => (
                  <MenuItem key={index} value={index}>
                    {scenario.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {testScenarios[selectedScenario] && (
              <Paper sx={{ p: 2, mb: 2, backgroundColor: '#f8f9fa' }}>
                <Typography variant="subtitle2" gutterBottom>
                  Request Details:
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2">
                      <strong>Method:</strong> {testScenarios[selectedScenario].request.method}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2">
                      <strong>URL:</strong> {testScenarios[selectedScenario].request.url}
                    </Typography>
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="body2" gutterBottom>
                      <strong>Headers:</strong>
                    </Typography>
                    <Box sx={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #dee2e6', 
                      borderRadius: 1, 
                      p: 1,
                      fontSize: '12px',
                      fontFamily: 'monospace'
                    }}>
                      {headersToString(testScenarios[selectedScenario].request.headers)}
                    </Box>
                  </Grid>
                  {testScenarios[selectedScenario].request.body && (
                    <Grid item xs={12}>
                      <Typography variant="body2" gutterBottom>
                        <strong>Body:</strong>
                      </Typography>
                      <Box sx={{ 
                        backgroundColor: 'white', 
                        border: '1px solid #dee2e6', 
                        borderRadius: 1, 
                        p: 1,
                        fontSize: '12px',
                        fontFamily: 'monospace',
                        maxHeight: '200px',
                        overflow: 'auto'
                      }}>
                        <pre style={{ margin: 0 }}>
                          {testScenarios[selectedScenario].request.body}
                        </pre>
                      </Box>
                    </Grid>
                  )}
                </Grid>
              </Paper>
            )}

            <Button
              variant="contained"
              startIcon={<RunIcon />}
              onClick={() => runTest(false)}
              disabled={loading}
              fullWidth
            >
              {loading ? 'Running Test...' : 'Run Test'}
            </Button>
          </Box>
        </TabPanel>

        <TabPanel value={tabValue} index={1}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom>
              Custom Test Request
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              Create a custom request to test your policy with specific parameters.
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Method</InputLabel>
                  <Select
                    value={customRequest.method}
                    onChange={(e) => setCustomRequest({
                      ...customRequest,
                      method: e.target.value
                    })}
                  >
                    <MenuItem value="GET">GET</MenuItem>
                    <MenuItem value="POST">POST</MenuItem>
                    <MenuItem value="PUT">PUT</MenuItem>
                    <MenuItem value="DELETE">DELETE</MenuItem>
                    <MenuItem value="PATCH">PATCH</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="URL"
                  value={customRequest.url}
                  onChange={(e) => setCustomRequest({
                    ...customRequest,
                    url: e.target.value
                  })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Headers (one per line, format: Key: Value)"
                  multiline
                  rows={4}
                  value={headersToString(customRequest.headers)}
                  onChange={(e) => setCustomRequest({
                    ...customRequest,
                    headers: parseHeaders(e.target.value)
                  })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Request Body"
                  multiline
                  rows={6}
                  value={customRequest.body}
                  onChange={(e) => setCustomRequest({
                    ...customRequest,
                    body: e.target.value
                  })}
                  placeholder="Enter JSON or text body here..."
                />
              </Grid>
            </Grid>

            <Button
              variant="contained"
              startIcon={<RunIcon />}
              onClick={() => runTest(true)}
              disabled={loading}
              fullWidth
              sx={{ mt: 2 }}
            >
              {loading ? 'Running Test...' : 'Run Custom Test'}
            </Button>
          </Box>
        </TabPanel>

        <TabPanel value={tabValue} index={2}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom>
              Test Results
            </Typography>

            {!testResult && (
              <Alert severity="info">
                No test results yet. Run a test to see the results here.
              </Alert>
            )}

            {testResult && (
              <Box>
                {/* Test Summary */}
                <Paper sx={{ p: 2, mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    {testResult.success ? (
                      <SuccessIcon color="success" sx={{ mr: 1 }} />
                    ) : (
                      <ErrorIcon color="error" sx={{ mr: 1 }} />
                    )}
                    <Typography variant="h6">
                      Test {testResult.success ? 'Passed' : 'Failed'}
                    </Typography>
                    <Chip
                      label={`${testResult.executionTime}ms`}
                      size="small"
                      sx={{ ml: 2 }}
                    />
                  </Box>

                  {testResult.error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {testResult.error}
                    </Alert>
                  )}
                </Paper>

                {/* Policy Response */}
                {testResult.response && (
                  <Accordion defaultExpanded>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography variant="subtitle1">
                        Policy Response
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                          <Typography variant="body2" gutterBottom>
                            <strong>Status Code:</strong>
                          </Typography>
                          <Chip
                            label={testResult.response.status}
                            color={testResult.response.status < 400 ? 'success' : 'error'}
                          />
                        </Grid>
                        <Grid item xs={12}>
                          <Typography variant="body2" gutterBottom>
                            <strong>Response Headers:</strong>
                          </Typography>
                          <Box sx={{ 
                            backgroundColor: '#f8f9fa', 
                            border: '1px solid #dee2e6', 
                            borderRadius: 1, 
                            p: 1,
                            fontSize: '12px',
                            fontFamily: 'monospace'
                          }}>
                            <pre style={{ margin: 0 }}>
                              {formatJSON(testResult.response.headers)}
                            </pre>
                          </Box>
                        </Grid>
                        {testResult.response.body && (
                          <Grid item xs={12}>
                            <Typography variant="body2" gutterBottom>
                              <strong>Response Body:</strong>
                            </Typography>
                            <Box sx={{ 
                              backgroundColor: '#f8f9fa', 
                              border: '1px solid #dee2e6', 
                              borderRadius: 1, 
                              p: 1,
                              fontSize: '12px',
                              fontFamily: 'monospace',
                              maxHeight: '300px',
                              overflow: 'auto'
                            }}>
                              <pre style={{ margin: 0 }}>
                                {typeof testResult.response.body === 'string' 
                                  ? testResult.response.body 
                                  : formatJSON(testResult.response.body)}
                              </pre>
                            </Box>
                          </Grid>
                        )}
                      </Grid>
                    </AccordionDetails>
                  </Accordion>
                )}

                {/* Execution Logs */}
                {testResult.logs && testResult.logs.length > 0 && (
                  <Accordion>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography variant="subtitle1">
                        Execution Logs ({testResult.logs.length})
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Box>
                        {testResult.logs.map((log, index) => (
                          <Box key={index} sx={{ mb: 1, display: 'flex', alignItems: 'flex-start' }}>
                            {log.level === 'error' && <ErrorIcon color="error" sx={{ mr: 1, mt: 0.5, fontSize: 16 }} />}
                            {log.level === 'warn' && <WarningIcon color="warning" sx={{ mr: 1, mt: 0.5, fontSize: 16 }} />}
                            {log.level === 'info' && <SuccessIcon color="info" sx={{ mr: 1, mt: 0.5, fontSize: 16 }} />}
                            <Box sx={{ flex: 1 }}>
                              <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                [{new Date(log.timestamp).toLocaleTimeString()}] {log.message}
                              </Typography>
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    </AccordionDetails>
                  </Accordion>
                )}

                {/* Raw Result */}
                {testResult.result && (
                  <Accordion>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography variant="subtitle1">
                        Raw Result
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Box sx={{ 
                        backgroundColor: '#f8f9fa', 
                        border: '1px solid #dee2e6', 
                        borderRadius: 1, 
                        p: 1,
                        fontSize: '12px',
                        fontFamily: 'monospace',
                        maxHeight: '400px',
                        overflow: 'auto'
                      }}>
                        <pre style={{ margin: 0 }}>
                          {formatJSON(testResult.result)}
                        </pre>
                      </Box>
                    </AccordionDetails>
                  </Accordion>
                )}
              </Box>
            )}
          </Box>
        </TabPanel>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};