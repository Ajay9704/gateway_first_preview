import React, { useRef, useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Alert,
  Tabs,
  Tab,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  PlayArrow as RunIcon,
  CheckCircle as ValidateIcon,
  FormatAlignLeft as FormatIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon
} from '@mui/icons-material';

interface PolicyEditorProps {
  code: string;
  onChange: (code: string) => void;
  readOnly?: boolean;
  height?: string;
}

interface ValidationResult {
  valid: boolean;
  errors: Array<{
    line: number;
    column: number;
    message: string;
    severity: 'error' | 'warning';
  }>;
}

export const PolicyEditor: React.FC<PolicyEditorProps> = ({
  code,
  onChange,
  readOnly = false,
  height = '400px'
}) => {
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tabValue, setTabValue] = useState(0);

  // Simple syntax highlighting for JavaScript
  const highlightCode = (code: string) => {
    return code
      .replace(/\b(function|const|let|var|if|else|for|while|return|async|await|try|catch|finally|class|extends|import|export|module|exports)\b/g, '<span class="keyword">$1</span>')
      .replace(/\b(true|false|null|undefined)\b/g, '<span class="literal">$1</span>')
      .replace(/"([^"\\]|\\.)*"/g, '<span class="string">"$1"</span>')
      .replace(/'([^'\\]|\\.)*'/g, '<span class="string">\'$1\'</span>')
      .replace(/\/\/.*$/gm, '<span class="comment">$&</span>')
      .replace(/\/\*[\s\S]*?\*\//g, '<span class="comment">$&</span>')
      .replace(/\b\d+\b/g, '<span class="number">$&</span>');
  };

  const validateCode = async () => {
    try {
      // Basic syntax validation
      const errors: ValidationResult['errors'] = [];
      
      // Check for basic syntax issues
      const lines = code.split('\n');
      let braceCount = 0;
      let parenCount = 0;
      
      lines.forEach((line, index) => {
        // Count braces and parentheses
        for (const char of line) {
          if (char === '{') braceCount++;
          if (char === '}') braceCount--;
          if (char === '(') parenCount++;
          if (char === ')') parenCount--;
        }
        
        // Check for dangerous patterns
        const dangerousPatterns = [
          { pattern: /require\s*\(/, message: 'require() is not allowed in policies' },
          { pattern: /import\s+/, message: 'import statements are not allowed in policies' },
          { pattern: /process\./, message: 'process object access is not allowed' },
          { pattern: /global\./, message: 'global object access is not allowed' },
          { pattern: /eval\s*\(/, message: 'eval() is not allowed in policies' },
          { pattern: /Function\s*\(/, message: 'Function constructor is not allowed' },
          { pattern: /setTimeout|setInterval/, message: 'Timers are not allowed in policies' },
          { pattern: /fs\.|child_process|net\.|http\.|https\./, message: 'Node.js modules are not allowed' }
        ];
        
        dangerousPatterns.forEach(({ pattern, message }) => {
          if (pattern.test(line)) {
            errors.push({
              line: index + 1,
              column: line.search(pattern) + 1,
              message,
              severity: 'error'
            });
          }
        });
        
        // Check for missing semicolons (warning)
        if (line.trim() && !line.trim().endsWith(';') && !line.trim().endsWith('{') && !line.trim().endsWith('}') && !line.includes('//')) {
          const trimmed = line.trim();
          if (trimmed.match(/^(const|let|var|return|throw)\s/) || trimmed.includes('=')) {
            errors.push({
              line: index + 1,
              column: line.length,
              message: 'Missing semicolon',
              severity: 'warning'
            });
          }
        }
      });
      
      // Check for unmatched braces/parentheses
      if (braceCount !== 0) {
        errors.push({
          line: lines.length,
          column: 1,
          message: `Unmatched braces: ${braceCount > 0 ? 'missing closing' : 'extra closing'} brace(s)`,
          severity: 'error'
        });
      }
      
      if (parenCount !== 0) {
        errors.push({
          line: lines.length,
          column: 1,
          message: `Unmatched parentheses: ${parenCount > 0 ? 'missing closing' : 'extra closing'} parenthesis`,
          severity: 'error'
        });
      }
      
      // Check for module.exports
      if (!code.includes('module.exports')) {
        errors.push({
          line: 1,
          column: 1,
          message: 'Policy must export a function using module.exports',
          severity: 'error'
        });
      }
      
      setValidation({
        valid: errors.filter(e => e.severity === 'error').length === 0,
        errors
      });
      
    } catch (error) {
      setValidation({
        valid: false,
        errors: [{
          line: 1,
          column: 1,
          message: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          severity: 'error'
        }]
      });
    }
  };

  const formatCode = () => {
    // Simple code formatting
    let formatted = code;
    
    // Add proper indentation
    const lines = formatted.split('\n');
    let indentLevel = 0;
    const indentSize = 2;
    
    const formattedLines = lines.map(line => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      
      // Decrease indent for closing braces
      if (trimmed.startsWith('}')) {
        indentLevel = Math.max(0, indentLevel - 1);
      }
      
      const indentedLine = ' '.repeat(indentLevel * indentSize) + trimmed;
      
      // Increase indent for opening braces
      if (trimmed.endsWith('{')) {
        indentLevel++;
      }
      
      return indentedLine;
    });
    
    onChange(formattedLines.join('\n'));
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = e.target as HTMLTextAreaElement;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      
      const newValue = code.substring(0, start) + '  ' + code.substring(end);
      onChange(newValue);
      
      // Set cursor position after the inserted spaces
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
  };

  useEffect(() => {
    if (code) {
      validateCode();
    }
  }, [code]);

  const policyTemplates = [
    {
      name: 'Request Validation',
      code: `// Request Validation Policy
module.exports = async function validateRequest(request, reply, options) {
  // Validate required headers
  if (!request.headers['content-type']) {
    return new Response('Content-Type header is required', { status: 400 });
  }
  
  // Validate request body for POST/PUT requests
  if (['POST', 'PUT'].includes(request.method) && !request.body) {
    return new Response('Request body is required', { status: 400 });
  }
  
  // Log validation success
  log.info(\`Request validation passed for \${request.url}\`);
  
  return request;
};`
    },
    {
      name: 'Rate Limiting',
      code: `// Custom Rate Limiting Policy
module.exports = async function customRateLimit(request, reply, options) {
  const clientIP = request.ip;
  const key = \`custom_rate_limit:\${clientIP}\`;
  
  // This would integrate with your rate limiting system
  // For demo purposes, we'll just add headers
  reply.header('X-Custom-RateLimit-Policy', 'active');
  reply.header('X-Client-IP', clientIP);
  
  // Example: Block requests from specific IPs
  const blockedIPs = config.blockedIPs || [];
  if (blockedIPs.includes(clientIP)) {
    return new Response('IP address is blocked', { status: 403 });
  }
  
  return request;
};`
    },
    {
      name: 'Response Transformation',
      code: `// Response Transformation Policy
module.exports = async function transformResponse(request, reply, options) {
  // This policy runs on the response hook
  // Add custom headers to all responses
  reply.header('X-API-Version', '1.0');
  reply.header('X-Response-Time', Date.now() - request.startTime);
  
  // Log response
  log.info(\`Response sent for \${request.method} \${request.url}\`);
  
  return request;
};`
    },
    {
      name: 'Authentication Check',
      code: `// Authentication Check Policy
module.exports = async function authCheck(request, reply, options) {
  const authHeader = request.headers.authorization;
  const apiKey = request.headers['x-api-key'];
  
  // Skip auth for health check endpoints
  if (request.url === '/health' || request.url === '/status') {
    return request;
  }
  
  // Check for authentication
  if (!authHeader && !apiKey) {
    return new Response('Authentication required', { 
      status: 401,
      headers: {
        'WWW-Authenticate': 'Bearer realm="API"'
      }
    });
  }
  
  // Validate API key format
  if (apiKey && !apiKey.startsWith('gw_')) {
    return new Response('Invalid API key format', { status: 401 });
  }
  
  log.info(\`Authentication check passed for \${request.url}\`);
  return request;
};`
    }
  ];

  return (
    <Box sx={{ 
      position: isFullscreen ? 'fixed' : 'relative',
      top: isFullscreen ? 0 : 'auto',
      left: isFullscreen ? 0 : 'auto',
      right: isFullscreen ? 0 : 'auto',
      bottom: isFullscreen ? 0 : 'auto',
      zIndex: isFullscreen ? 9999 : 'auto',
      backgroundColor: isFullscreen ? 'white' : 'transparent',
      height: isFullscreen ? '100vh' : height
    }}>
      <Paper sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Editor Header */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          p: 1, 
          borderBottom: 1, 
          borderColor: 'divider' 
        }}>
          <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
            <Tab label="Code Editor" />
            <Tab label="Templates" />
          </Tabs>
          
          <Box>
            {!readOnly && (
              <>
                <Tooltip title="Validate Code">
                  <IconButton size="small" onClick={validateCode}>
                    <ValidateIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Format Code">
                  <IconButton size="small" onClick={formatCode}>
                    <FormatIcon />
                  </IconButton>
                </Tooltip>
              </>
            )}
            <Tooltip title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
              <IconButton size="small" onClick={toggleFullscreen}>
                {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* Validation Results */}
        {validation && validation.errors.length > 0 && (
          <Box sx={{ p: 1 }}>
            {validation.errors.map((error, index) => (
              <Alert 
                key={index} 
                severity={error.severity} 
                sx={{ mb: 1, fontSize: '0.875rem' }}
              >
                Line {error.line}, Column {error.column}: {error.message}
              </Alert>
            ))}
          </Box>
        )}

        {/* Editor Content */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {tabValue === 0 && (
            <Box sx={{ flex: 1, position: 'relative' }}>
              <textarea
                ref={editorRef}
                value={code}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                readOnly={readOnly}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  outline: 'none',
                  padding: '16px',
                  fontFamily: 'Monaco, Menlo, "Ubuntu Mono", monospace',
                  fontSize: '14px',
                  lineHeight: '1.5',
                  backgroundColor: '#f8f9fa',
                  resize: 'none',
                  whiteSpace: 'pre',
                  overflowWrap: 'normal',
                  overflowX: 'auto'
                }}
                placeholder="Enter your policy code here..."
              />
              
              {/* Line numbers */}
              <Box sx={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: '50px',
                backgroundColor: '#e9ecef',
                borderRight: '1px solid #dee2e6',
                padding: '16px 8px',
                fontSize: '14px',
                lineHeight: '1.5',
                fontFamily: 'Monaco, Menlo, "Ubuntu Mono", monospace',
                color: '#6c757d',
                userSelect: 'none',
                pointerEvents: 'none'
              }}>
                {code.split('\n').map((_, index) => (
                  <div key={index}>{index + 1}</div>
                ))}
              </Box>
            </Box>
          )}

          {tabValue === 1 && (
            <Box sx={{ flex: 1, p: 2, overflow: 'auto' }}>
              <Typography variant="h6" gutterBottom>
                Policy Templates
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                Click on a template to use it as a starting point for your policy.
              </Typography>
              
              {policyTemplates.map((template, index) => (
                <Paper key={index} sx={{ mb: 2, p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="subtitle1">
                      {template.name}
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        onChange(template.code);
                        setTabValue(0);
                      }}
                      disabled={readOnly}
                    >
                      Use Template
                    </Button>
                  </Box>
                  <Box sx={{
                    backgroundColor: '#f8f9fa',
                    border: '1px solid #dee2e6',
                    borderRadius: 1,
                    p: 1,
                    fontSize: '12px',
                    fontFamily: 'Monaco, Menlo, "Ubuntu Mono", monospace',
                    maxHeight: '200px',
                    overflow: 'auto'
                  }}>
                    <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                      {template.code}
                    </pre>
                  </Box>
                </Paper>
              ))}
            </Box>
          )}
        </Box>

        {/* Editor Footer */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          p: 1, 
          borderTop: 1, 
          borderColor: 'divider',
          backgroundColor: '#f8f9fa'
        }}>
          <Typography variant="caption" color="textSecondary">
            Lines: {code.split('\n').length} | Characters: {code.length}
            {validation && (
              <> | Status: <span style={{ color: validation.valid ? 'green' : 'red' }}>
                {validation.valid ? 'Valid' : 'Invalid'}
              </span></>
            )}
          </Typography>
          
          <Typography variant="caption" color="textSecondary">
            Press Tab for indentation | Ctrl+S to save
          </Typography>
        </Box>
      </Paper>

      {/* CSS for syntax highlighting */}
      <style>
        {`
          .keyword { color: #0066cc; font-weight: bold; }
          .literal { color: #cc6600; }
          .string { color: #009900; }
          .comment { color: #999999; font-style: italic; }
          .number { color: #cc0066; }
        `}
      </style>
    </Box>
  );
};