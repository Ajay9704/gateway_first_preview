import React from 'react';
import { Box, Typography, Container, Paper, Tabs, Tab } from '@mui/material';
import { styled } from '@mui/material/styles';

const ShowcaseSection = styled(Box)(({ theme }) => ({
  py: 8,
  backgroundColor: '#1a1a1a',
  color: 'white',
}));

const CodeBlock = styled(Paper)(({ theme }) => ({
  backgroundColor: '#2d2d2d',
  color: '#f8f8f2',
  padding: theme.spacing(3),
  borderRadius: '12px',
  fontFamily: 'Monaco, Menlo, "Ubuntu Mono", monospace',
  fontSize: '14px',
  lineHeight: 1.6,
  overflow: 'auto',
  border: '1px solid #404040',
}));

const CodeShowcase: React.FC = () => {
  const [selectedTab, setSelectedTab] = React.useState(0);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setSelectedTab(newValue);
  };

  const codeExamples = [
    {
      title: 'Custom Roles-based Access Policy',
      code: `export default async function customPolicy(req, ctx, opts) {
  if (req.user.data.roles.includes(opts.role)) {
    return req;
  }
  
  return new Response("User does not have the correct permissions", {
    status: 403,
  });
}`,
    },
    {
      title: 'Custom Quotas',
      code: `export default async function quotaPolicy(req, ctx, opts) {
  const usage = await ctx.data.get(\`usage:\${req.user.sub}\`);
  
  if (usage >= opts.limit) {
    return new Response("Quota exceeded", {
      status: 429,
      headers: {
        "X-RateLimit-Limit": opts.limit.toString(),
        "X-RateLimit-Remaining": "0"
      }
    });
  }
  
  await ctx.data.set(\`usage:\${req.user.sub}\`, usage + 1);
  return req;
}`,
    },
    {
      title: 'Dynamic Rate Limiting',
      code: `export default async function dynamicRateLimit(req, ctx, opts) {
  // Check user tier for different limits
  const userTier = req.user.data.tier || 'free';
  const limits = {
    free: 100,
    pro: 1000,
    enterprise: 10000
  };
  
  const limit = limits[userTier];
  const key = \`rate_limit:\${req.user.sub}:\${userTier}\`;
  
  const current = await ctx.data.get(key) || 0;
  
  if (current >= limit) {
    return new Response('Rate limit exceeded', { 
      status: 429,
      headers: {
        'X-RateLimit-Limit': limit.toString(),
        'X-RateLimit-Remaining': '0'
      }
    });
  }
  
  await ctx.data.set(key, current + 1, { ttl: 3600 });
  return req;
}`,
    },
  ];

  return (
    <ShowcaseSection>
      <Container maxWidth="lg">
        <Typography
          variant="h3"
          component="h2"
          sx={{
            textAlign: 'center',
            mb: 2,
            fontWeight: 700,
            background: 'linear-gradient(45deg, #fff, #e3f2fd)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Programmable you say? Show me the code
        </Typography>

        <Typography
          variant="h6"
          sx={{
            textAlign: 'center',
            mb: 6,
            opacity: 0.8,
            maxWidth: '600px',
            mx: 'auto',
          }}
        >
          Write custom policies in TypeScript. No XML, no JSON strings, just code.
        </Typography>

        <Box sx={{ mb: 3 }}>
          <Tabs
            value={selectedTab}
            onChange={handleTabChange}
            centered
            sx={{
              '& .MuiTab-root': {
                color: 'rgba(255, 255, 255, 0.7)',
                textTransform: 'none',
                fontWeight: 500,
                '&.Mui-selected': {
                  color: 'white',
                },
              },
              '& .MuiTabs-indicator': {
                backgroundColor: '#667eea',
              },
            }}
          >
            {codeExamples.map((example, index) => (
              <Tab key={index} label={example.title} />
            ))}
          </Tabs>
        </Box>

        <CodeBlock elevation={0}>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            <code>{codeExamples[selectedTab].code}</code>
          </pre>
        </CodeBlock>

        <Typography
          variant="body1"
          sx={{
            textAlign: 'center',
            mt: 4,
            opacity: 0.8,
            fontStyle: 'italic',
          }}
        >
          // Check user is in correct role, or return 403
          <br />
          if (request.user.data.roles.includes(options.role)) &#123;
          <br />
          &nbsp;&nbsp;return request;
          <br />
          &#125;
          <br />
          <br />
          return new Response('Access denied', &#123; status: 403 &#125;);
        </Typography>
      </Container>
    </ShowcaseSection>
  );
};

export default CodeShowcase;