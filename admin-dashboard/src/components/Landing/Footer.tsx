import React from 'react';
import { Box, Typography, Container, Grid, Link, Divider } from '@mui/material';
import { styled } from '@mui/material/styles';

const FooterSection = styled(Box)(({ theme }) => ({
  backgroundColor: '#1a1a1a',
  color: 'white',
  py: 6,
}));

const FooterLink = styled(Link)(({ theme }) => ({
  color: 'rgba(255, 255, 255, 0.7)',
  textDecoration: 'none',
  fontSize: '0.9rem',
  '&:hover': {
    color: 'white',
    textDecoration: 'underline',
  },
}));

const FooterTitle = styled(Typography)(({ theme }) => ({
  fontWeight: 600,
  marginBottom: theme.spacing(2),
  color: 'white',
}));

const Logo = styled(Typography)(({ theme }) => ({
  fontWeight: 800,
  fontSize: '1.5rem',
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  backgroundClip: 'text',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  marginBottom: theme.spacing(2),
}));

const Footer: React.FC = () => {
  const footerSections = [
    {
      title: 'Features',
      links: [
        'API Key Management',
        'Developer Portal',
        'Model Context Protocol',
        'Monetization',
        'Multi-cloud',
        'OpenAPI Native',
        'Preview: AI Gateway',
        'Programmable',
        'Rate Limiting',
        'Unlimited Environments',
      ],
    },
    {
      title: 'Developers',
      links: [
        'Documentation',
        'Blog',
        'Learning Center',
        'Community',
        'Changelog',
        'Integrations',
      ],
    },
    {
      title: 'Product',
      links: [
        'Pricing',
        'Support',
        'Sign In',
        'Customer Stories',
        'Product Comparisons',
      ],
    },
    {
      title: 'Company',
      links: [
        'About Us',
        'Media Kit',
        'Careers',
        'Status',
        'Trust & Compliance',
        'Privacy Policy',
        'Security Policies',
        'Terms of Service',
      ],
    },
  ];

  const comparisons = [
    'vs. Apigee',
    'vs. AWS API Gateway',
    'vs. Azure API Management',
    'vs. Kong',
    'vs. MuleSoft',
    'vs. Solo.io',
    'vs. Tyk',
  ];

  return (
    <FooterSection>
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          <Grid item xs={12} md={3}>
            <Logo variant="h6" component="div">
              Zuplo
            </Logo>
            <Typography
              variant="body2"
              sx={{
                color: 'rgba(255, 255, 255, 0.7)',
                mb: 3,
                lineHeight: 1.6,
              }}
            >
              API management, but easy. Easy to learn, easy to customize, easy to deploy.
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: 'rgba(255, 255, 255, 0.5)',
                fontSize: '0.8rem',
              }}
            >
              © 2025 zuplo. All rights reserved.
            </Typography>
          </Grid>

          {footerSections.map((section, index) => (
            <Grid item xs={12} sm={6} md={2} key={index}>
              <FooterTitle variant="subtitle1">
                {section.title}
              </FooterTitle>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {section.links.map((link, linkIndex) => (
                  <FooterLink key={linkIndex} href="#" component="a">
                    {link}
                  </FooterLink>
                ))}
              </Box>
            </Grid>
          ))}

          <Grid item xs={12} sm={6} md={2}>
            <FooterTitle variant="subtitle1">
              Comparisons
            </FooterTitle>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {comparisons.map((comparison, index) => (
                <FooterLink key={index} href="#" component="a">
                  {comparison}
                </FooterLink>
              ))}
            </Box>
          </Grid>
        </Grid>

        <Divider sx={{ my: 4, borderColor: 'rgba(255, 255, 255, 0.1)' }} />

        <Box sx={{ textAlign: 'center' }}>
          <Typography
            variant="body2"
            sx={{
              color: 'rgba(255, 255, 255, 0.7)',
              mb: 2,
            }}
          >
            Join Our Newsletter
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: 'rgba(255, 255, 255, 0.5)',
              fontSize: '0.8rem',
            }}
          >
            Trust & Compliance
          </Typography>
        </Box>
      </Container>
    </FooterSection>
  );
};

export default Footer;