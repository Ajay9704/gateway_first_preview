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
  Grid,
  Card,
  CardContent,
  CardActions,
  Chip,
  TextField,
  InputAdornment,
  Tabs,
  Tab,
  Rating,
  Avatar,
  Divider,
  Alert,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Search as SearchIcon,
  GetApp as InstallIcon,
  Visibility as PreviewIcon,
  Star as StarIcon,
  Download as DownloadIcon,
  Security as SecurityIcon,
  Speed as PerformanceIcon,
  Code as CodeIcon,
  Verified as VerifiedIcon
} from '@mui/icons-material';
import { policyService } from '../../services/policyService';
import { PolicyEditor } from './PolicyEditor';

interface MarketplacePolicy {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  author: {
    name: string;
    avatar?: string;
    verified: boolean;
  };
  version: string;
  rating: number;
  downloads: number;
  code: string;
  config: any;
  documentation: string;
  examples: Array<{
    name: string;
    description: string;
    request: any;
    expectedResponse: any;
  }>;
  requirements: string[];
  compatibility: string[];
  license: string;
  createdAt: string;
  updatedAt: string;
}

interface PolicyMarketplaceProps {
  open: boolean;
  onClose: () => void;
  onInstall: () => void;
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
      id={`marketplace-tabpanel-${index}`}
      aria-labelledby={`marketplace-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

export const PolicyMarketplace: React.FC<PolicyMarketplaceProps> = ({
  open,
  onClose,
  onInstall
}) => {
  const [policies, setPolicies] = useState<MarketplacePolicy[]>([]);
  const [filteredPolicies, setFilteredPolicies] = useState<MarketplacePolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPolicy, setSelectedPolicy] = useState<MarketplacePolicy | null>(null);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [tabValue, setTabValue] = useState(0);

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'security', label: 'Security' },
    { value: 'validation', label: 'Validation' },
    { value: 'transformation', label: 'Transformation' },
    { value: 'monitoring', label: 'Monitoring' },
    { value: 'rate-limiting', label: 'Rate Limiting' },
    { value: 'authentication', label: 'Authentication' },
    { value: 'logging', label: 'Logging' },
    { value: 'caching', label: 'Caching' }
  ];

  useEffect(() => {
    if (open) {
      loadMarketplacePolicies();
    }
  }, [open]);

  useEffect(() => {
    filterPolicies();
  }, [policies, searchTerm, selectedCategory]);

  const loadMarketplacePolicies = async () => {
    try {
      setLoading(true);
      // In a real implementation, this would fetch from a marketplace API
      const marketplacePolicies: MarketplacePolicy[] = [
        {
          id: 'security-headers',
          name: 'Security Headers',
          description: 'Adds essential security headers to all responses including CORS, CSP, and HSTS',
          category: 'security',
          tags: ['security', 'headers', 'cors', 'csp'],
          author: {
            name: 'Security Team',
            verified: true
          },
          version: '1.2.0',
          rating: 4.8,
          downloads: 15420,
          code: `// Security Headers Policy
module.exports = async function securityHeaders(request, reply, options) {
  // Add security headers to response
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'DENY');
  reply.header('X-XSS-Protection', '1; mode=block');
  reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Content Security Policy
  const csp = config.csp || "default-src 'self'";
  reply.header('Content-Security-Policy', csp);
  
  // CORS headers if enabled
  if (config.cors && config.cors.enabled) {
    reply.header('Access-Control-Allow-Origin', config.cors.origin || '*');
    reply.header('Access-Control-Allow-Methods', config.cors.methods || 'GET,POST,PUT,DELETE');
    reply.header('Access-Control-Allow-Headers', config.cors.headers || 'Content-Type,Authorization');
  }
  
  log.info('Security headers added to response');
  return request;
};`,
          config: {
            priority: 10,
            timeout: 1000,
            critical: false,
            hooks: ['onResponse'],
            csp: "default-src 'self'",
            cors: {
              enabled: true,
              origin: '*',
              methods: 'GET,POST,PUT,DELETE',
              headers: 'Content-Type,Authorization'
            }
          },
          documentation: `# Security Headers Policy

This policy automatically adds essential security headers to all API responses to protect against common web vulnerabilities.

## Features
- Content Security Policy (CSP)
- Cross-Origin Resource Sharing (CORS)
- HTTP Strict Transport Security (HSTS)
- X-Frame-Options
- X-Content-Type-Options
- X-XSS-Protection

## Configuration
Configure CSP and CORS settings in the policy configuration.`,
          examples: [
            {
              name: 'Basic Usage',
              description: 'Default security headers',
              request: { method: 'GET', url: '/api/data' },
              expectedResponse: {
                headers: {
                  'X-Content-Type-Options': 'nosniff',
                  'X-Frame-Options': 'DENY'
                }
              }
            }
          ],
          requirements: [],
          compatibility: ['v1.0+'],
          license: 'MIT',
          createdAt: '2024-01-15T10:00:00Z',
          updatedAt: '2024-02-01T14:30:00Z'
        },
        {
          id: 'request-validator',
          name: 'Request Validator',
          description: 'Comprehensive request validation with JSON schema support and custom rules',
          category: 'validation',
          tags: ['validation', 'schema', 'json', 'security'],
          author: {
            name: 'API Team',
            verified: true
          },
          version: '2.1.0',
          rating: 4.6,
          downloads: 8930,
          code: `// Request Validator Policy
module.exports = async function requestValidator(request, reply, options) {
  // Skip validation for GET requests if configured
  if (request.method === 'GET' && config.skipGet) {
    return request;
  }
  
  // Validate Content-Type for POST/PUT requests
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    const contentType = request.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      return new Response('Content-Type must be application/json', { status: 400 });
    }
  }
  
  // Validate required headers
  const requiredHeaders = config.requiredHeaders || [];
  for (const header of requiredHeaders) {
    if (!request.headers[header.toLowerCase()]) {
      return new Response(\`Missing required header: \${header}\`, { status: 400 });
    }
  }
  
  // Validate request body size
  const maxSize = config.maxBodySize || 1024 * 1024; // 1MB default
  const contentLength = parseInt(request.headers['content-length'] || '0');
  if (contentLength > maxSize) {
    return new Response('Request body too large', { status: 413 });
  }
  
  // Validate JSON body structure
  if (request.body && config.schema) {
    try {
      const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body;
      
      // Simple schema validation (in real implementation, use a proper JSON schema validator)
      if (config.schema.required) {
        for (const field of config.schema.required) {
          if (!(field in body)) {
            return new Response(\`Missing required field: \${field}\`, { status: 400 });
          }
        }
      }
    } catch (error) {
      return new Response('Invalid JSON in request body', { status: 400 });
    }
  }
  
  log.info(\`Request validation passed for \${request.method} \${request.url}\`);
  return request;
};`,
          config: {
            priority: 20,
            timeout: 2000,
            critical: true,
            hooks: ['onRequest'],
            skipGet: true,
            requiredHeaders: ['Authorization'],
            maxBodySize: 1048576,
            schema: {
              required: ['name', 'email']
            }
          },
          documentation: `# Request Validator Policy

Validates incoming requests against configurable rules and JSON schemas.

## Features
- Content-Type validation
- Required headers validation
- Request body size limits
- JSON schema validation
- Custom validation rules

## Configuration
Set validation rules in the policy configuration including required headers, body size limits, and JSON schema.`,
          examples: [
            {
              name: 'Valid Request',
              description: 'Request with all required fields',
              request: {
                method: 'POST',
                url: '/api/users',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token' },
                body: { name: 'John Doe', email: 'john@example.com' }
              },
              expectedResponse: { status: 200 }
            }
          ],
          requirements: [],
          compatibility: ['v1.0+'],
          license: 'MIT',
          createdAt: '2024-01-10T08:00:00Z',
          updatedAt: '2024-01-25T16:45:00Z'
        },
        {
          id: 'rate-limiter-advanced',
          name: 'Advanced Rate Limiter',
          description: 'Sophisticated rate limiting with multiple algorithms and custom rules',
          category: 'rate-limiting',
          tags: ['rate-limiting', 'throttling', 'performance', 'security'],
          author: {
            name: 'Performance Team',
            verified: true
          },
          version: '1.5.0',
          rating: 4.9,
          downloads: 12750,
          code: `// Advanced Rate Limiter Policy
module.exports = async function advancedRateLimit(request, reply, options) {
  const clientId = request.headers['x-api-key'] || request.ip;
  const endpoint = request.url;
  const method = request.method;
  
  // Create rate limit key
  const rateLimitKey = \`advanced_rate_limit:\${clientId}:\${method}:\${endpoint}\`;
  
  // Get current timestamp
  const now = Date.now();
  const windowStart = Math.floor(now / (config.windowMs || 60000)) * (config.windowMs || 60000);
  
  // Simulate rate limit check (in real implementation, use Redis or similar)
  const currentCount = 1; // This would be fetched from storage
  const limit = config.limit || 100;
  
  // Add rate limit headers
  reply.header('X-RateLimit-Limit', limit);
  reply.header('X-RateLimit-Remaining', Math.max(0, limit - currentCount));
  reply.header('X-RateLimit-Reset', windowStart + (config.windowMs || 60000));
  
  // Check if rate limit exceeded
  if (currentCount > limit) {
    // Apply different strategies based on configuration
    if (config.strategy === 'delay') {
      // Delay the request
      const delay = Math.min(config.maxDelay || 5000, currentCount * 100);
      reply.header('Retry-After', Math.ceil(delay / 1000));
      
      // In a real implementation, you would actually delay the request
      log.warn(\`Rate limit exceeded for \${clientId}, delaying by \${delay}ms\`);
    } else {
      // Block the request
      log.warn(\`Rate limit exceeded for \${clientId}, blocking request\`);
      return new Response('Rate limit exceeded', { 
        status: 429,
        headers: {
          'Retry-After': Math.ceil((config.windowMs || 60000) / 1000).toString()
        }
      });
    }
  }
  
  // Log rate limit info
  log.info(\`Rate limit check passed for \${clientId}: \${currentCount}/\${limit}\`);
  return request;
};`,
          config: {
            priority: 30,
            timeout: 1500,
            critical: false,
            hooks: ['onRequest'],
            limit: 100,
            windowMs: 60000,
            strategy: 'block',
            maxDelay: 5000
          },
          documentation: `# Advanced Rate Limiter Policy

Implements sophisticated rate limiting with multiple algorithms and strategies.

## Features
- Sliding window rate limiting
- Per-endpoint rate limits
- Multiple strategies (block, delay)
- Custom rate limit headers
- Configurable time windows

## Configuration
Configure rate limits, time windows, and strategies in the policy configuration.`,
          examples: [
            {
              name: 'Normal Request',
              description: 'Request within rate limits',
              request: { method: 'GET', url: '/api/data' },
              expectedResponse: {
                status: 200,
                headers: { 'X-RateLimit-Remaining': '99' }
              }
            }
          ],
          requirements: ['Redis (recommended)'],
          compatibility: ['v1.0+'],
          license: 'MIT',
          createdAt: '2024-01-20T12:00:00Z',
          updatedAt: '2024-02-05T09:15:00Z'
        },
        {
          id: 'response-transformer',
          name: 'Response Transformer',
          description: 'Transform and enrich API responses with custom data and formatting',
          category: 'transformation',
          tags: ['transformation', 'response', 'formatting', 'enrichment'],
          author: {
            name: 'Integration Team',
            verified: false
          },
          version: '1.0.3',
          rating: 4.3,
          downloads: 5670,
          code: `// Response Transformer Policy
module.exports = async function responseTransformer(request, reply, options) {
  // This policy runs on the response hook
  
  // Add metadata to response
  if (config.addMetadata) {
    const metadata = {
      timestamp: new Date().toISOString(),
      requestId: request.id || crypto.randomUUID(),
      version: config.apiVersion || '1.0',
      server: config.serverName || 'api-gateway'
    };
    
    // Add metadata header
    reply.header('X-API-Metadata', JSON.stringify(metadata));
  }
  
  // Add performance metrics
  if (config.addPerformanceMetrics && request.startTime) {
    const responseTime = Date.now() - request.startTime;
    reply.header('X-Response-Time', \`\${responseTime}ms\`);
  }
  
  // Transform response format if configured
  if (config.wrapResponse) {
    // This would modify the response body in a real implementation
    log.info('Response wrapped with additional metadata');
  }
  
  // Add custom headers
  if (config.customHeaders) {
    Object.entries(config.customHeaders).forEach(([key, value]) => {
      reply.header(key, value);
    });
  }
  
  log.info(\`Response transformed for \${request.method} \${request.url}\`);
  return request;
};`,
          config: {
            priority: 90,
            timeout: 1000,
            critical: false,
            hooks: ['onResponse'],
            addMetadata: true,
            addPerformanceMetrics: true,
            wrapResponse: false,
            apiVersion: '1.0',
            serverName: 'api-gateway',
            customHeaders: {
              'X-Powered-By': 'Custom API Gateway'
            }
          },
          documentation: `# Response Transformer Policy

Transforms and enriches API responses with additional metadata and custom formatting.

## Features
- Add response metadata
- Performance metrics
- Custom headers
- Response wrapping
- Configurable transformations

## Configuration
Configure transformation options in the policy configuration.`,
          examples: [
            {
              name: 'Enhanced Response',
              description: 'Response with added metadata',
              request: { method: 'GET', url: '/api/users' },
              expectedResponse: {
                headers: {
                  'X-Response-Time': '45ms',
                  'X-Powered-By': 'Custom API Gateway'
                }
              }
            }
          ],
          requirements: [],
          compatibility: ['v1.0+'],
          license: 'Apache-2.0',
          createdAt: '2024-02-01T14:00:00Z',
          updatedAt: '2024-02-10T11:30:00Z'
        }
      ];
      
      setPolicies(marketplacePolicies);
    } catch (err) {
      setError('Failed to load marketplace policies');
      console.error('Error loading marketplace policies:', err);
    } finally {
      setLoading(false);
    }
  };

  const filterPolicies = () => {
    let filtered = policies;

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(policy => policy.category === selectedCategory);
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(policy =>
        policy.name.toLowerCase().includes(term) ||
        policy.description.toLowerCase().includes(term) ||
        policy.tags.some(tag => tag.toLowerCase().includes(term))
      );
    }

    setFilteredPolicies(filtered);
  };

  const handlePreviewPolicy = (policy: MarketplacePolicy) => {
    setSelectedPolicy(policy);
    setPreviewDialogOpen(true);
  };

  const handleInstallPolicy = async (policy: MarketplacePolicy) => {
    try {
      await policyService.installMarketplacePolicy(policy.id, {
        name: policy.name,
        description: policy.description,
        code: policy.code,
        config: policy.config
      });
      
      onInstall();
      onClose();
    } catch (err) {
      setError('Failed to install policy');
      console.error('Error installing policy:', err);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'security':
        return <SecurityIcon />;
      case 'rate-limiting':
        return <PerformanceIcon />;
      default:
        return <CodeIcon />;
    }
  };

  if (loading) {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
        <DialogContent>
          <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
            <Typography>Loading marketplace...</Typography>
          </Box>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="xl" fullWidth>
        <DialogTitle>
          Policy Marketplace
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {/* Search and Filters */}
          <Box sx={{ mb: 3 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  placeholder="Search policies..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <Tabs
                  value={selectedCategory}
                  onChange={(_, newValue) => setSelectedCategory(newValue)}
                  variant="scrollable"
                  scrollButtons="auto"
                >
                  {categories.map((category) => (
                    <Tab
                      key={category.value}
                      label={category.label}
                      value={category.value}
                    />
                  ))}
                </Tabs>
              </Grid>
            </Grid>
          </Box>

          {/* Policy Grid */}
          <Grid container spacing={3}>
            {filteredPolicies.map((policy) => (
              <Grid item xs={12} md={6} lg={4} key={policy.id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flex: 1 }}>
                    <Box display="flex" alignItems="center" mb={1}>
                      {getCategoryIcon(policy.category)}
                      <Typography variant="h6" sx={{ ml: 1, flex: 1 }}>
                        {policy.name}
                      </Typography>
                      {policy.author.verified && (
                        <Tooltip title="Verified Author">
                          <VerifiedIcon color="primary" fontSize="small" />
                        </Tooltip>
                      )}
                    </Box>

                    <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                      {policy.description}
                    </Typography>

                    <Box display="flex" alignItems="center" mb={2}>
                      <Avatar sx={{ width: 24, height: 24, mr: 1 }}>
                        {policy.author.name[0]}
                      </Avatar>
                      <Typography variant="body2" color="textSecondary">
                        {policy.author.name}
                      </Typography>
                    </Box>

                    <Box display="flex" alignItems="center" mb={2}>
                      <Rating value={policy.rating} precision={0.1} size="small" readOnly />
                      <Typography variant="body2" color="textSecondary" sx={{ ml: 1 }}>
                        ({policy.rating})
                      </Typography>
                      <Box sx={{ ml: 'auto' }}>
                        <Typography variant="body2" color="textSecondary">
                          <DownloadIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: 'middle' }} />
                          {policy.downloads.toLocaleString()}
                        </Typography>
                      </Box>
                    </Box>

                    <Box display="flex" flexWrap="wrap" gap={0.5} mb={2}>
                      {policy.tags.slice(0, 3).map((tag) => (
                        <Chip key={tag} label={tag} size="small" variant="outlined" />
                      ))}
                      {policy.tags.length > 3 && (
                        <Chip label={`+${policy.tags.length - 3}`} size="small" variant="outlined" />
                      )}
                    </Box>

                    <Divider sx={{ mb: 2 }} />

                    <Typography variant="body2" color="textSecondary">
                      Version: {policy.version} • License: {policy.license}
                    </Typography>
                  </CardContent>

                  <CardActions>
                    <Button
                      size="small"
                      startIcon={<PreviewIcon />}
                      onClick={() => handlePreviewPolicy(policy)}
                    >
                      Preview
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<InstallIcon />}
                      onClick={() => handleInstallPolicy(policy)}
                    >
                      Install
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>

          {filteredPolicies.length === 0 && (
            <Box textAlign="center" py={4}>
              <Typography variant="h6" color="textSecondary">
                No policies found
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Try adjusting your search terms or category filter
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Policy Preview Dialog */}
      <Dialog
        open={previewDialogOpen}
        onClose={() => setPreviewDialogOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          {selectedPolicy?.name} - Preview
        </DialogTitle>
        <DialogContent>
          {selectedPolicy && (
            <Box>
              <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
                <Tab label="Overview" />
                <Tab label="Code" />
                <Tab label="Documentation" />
                <Tab label="Examples" />
              </Tabs>

              <TabPanel value={tabValue} index={0}>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={8}>
                    <Typography variant="body1" paragraph>
                      {selectedPolicy.description}
                    </Typography>
                    
                    <Typography variant="h6" gutterBottom>
                      Features
                    </Typography>
                    <Box display="flex" flexWrap="wrap" gap={1} mb={2}>
                      {selectedPolicy.tags.map((tag) => (
                        <Chip key={tag} label={tag} size="small" />
                      ))}
                    </Box>

                    <Typography variant="h6" gutterBottom>
                      Requirements
                    </Typography>
                    {selectedPolicy.requirements.length > 0 ? (
                      <ul>
                        {selectedPolicy.requirements.map((req, index) => (
                          <li key={index}>
                            <Typography variant="body2">{req}</Typography>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Typography variant="body2" color="textSecondary">
                        No special requirements
                      </Typography>
                    )}
                  </Grid>
                  
                  <Grid item xs={12} md={4}>
                    <Paper sx={{ p: 2 }}>
                      <Typography variant="h6" gutterBottom>
                        Policy Info
                      </Typography>
                      <Typography variant="body2" gutterBottom>
                        <strong>Version:</strong> {selectedPolicy.version}
                      </Typography>
                      <Typography variant="body2" gutterBottom>
                        <strong>Author:</strong> {selectedPolicy.author.name}
                      </Typography>
                      <Typography variant="body2" gutterBottom>
                        <strong>License:</strong> {selectedPolicy.license}
                      </Typography>
                      <Typography variant="body2" gutterBottom>
                        <strong>Downloads:</strong> {selectedPolicy.downloads.toLocaleString()}
                      </Typography>
                      <Box display="flex" alignItems="center" mt={1}>
                        <Rating value={selectedPolicy.rating} precision={0.1} size="small" readOnly />
                        <Typography variant="body2" sx={{ ml: 1 }}>
                          ({selectedPolicy.rating})
                        </Typography>
                      </Box>
                    </Paper>
                  </Grid>
                </Grid>
              </TabPanel>

              <TabPanel value={tabValue} index={1}>
                <PolicyEditor
                  code={selectedPolicy.code}
                  onChange={() => {}}
                  readOnly={true}
                  height="500px"
                />
              </TabPanel>

              <TabPanel value={tabValue} index={2}>
                <Box sx={{ 
                  backgroundColor: '#f8f9fa', 
                  border: '1px solid #dee2e6', 
                  borderRadius: 1, 
                  p: 2,
                  fontFamily: 'monospace',
                  whiteSpace: 'pre-wrap'
                }}>
                  {selectedPolicy.documentation}
                </Box>
              </TabPanel>

              <TabPanel value={tabValue} index={3}>
                {selectedPolicy.examples.map((example, index) => (
                  <Paper key={index} sx={{ p: 2, mb: 2 }}>
                    <Typography variant="h6" gutterBottom>
                      {example.name}
                    </Typography>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      {example.description}
                    </Typography>
                    
                    <Grid container spacing={2}>
                      <Grid item xs={12} md={6}>
                        <Typography variant="subtitle2" gutterBottom>
                          Request:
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
                            {JSON.stringify(example.request, null, 2)}
                          </pre>
                        </Box>
                      </Grid>
                      
                      <Grid item xs={12} md={6}>
                        <Typography variant="subtitle2" gutterBottom>
                          Expected Response:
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
                            {JSON.stringify(example.expectedResponse, null, 2)}
                          </pre>
                        </Box>
                      </Grid>
                    </Grid>
                  </Paper>
                ))}
              </TabPanel>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewDialogOpen(false)}>
            Close
          </Button>
          {selectedPolicy && (
            <Button
              variant="contained"
              startIcon={<InstallIcon />}
              onClick={() => {
                handleInstallPolicy(selectedPolicy);
                setPreviewDialogOpen(false);
              }}
            >
              Install Policy
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
};