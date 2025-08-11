import React from 'react';
import { Box, Typography, Container, Card, CardContent, Avatar } from '@mui/material';
import { styled } from '@mui/material/styles';

const TestimonialsSection = styled(Box)(({ theme }) => ({
  py: 8,
  backgroundColor: '#f8fafc',
}));

const TestimonialCard = styled(Card)(({ theme }) => ({
  height: '100%',
  border: '1px solid #e2e8f0',
  transition: 'all 0.3s ease',
  '&:hover': {
    transform: 'translateY(-4px)',
    boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
  },
}));

const testimonials = [
  {
    name: 'Matt Hodgson',
    role: 'CTO, Vendr',
    avatar: 'MH',
    content: 'Zuplo lets us focus on our API\'s value, not the infrastructure. Native GitOps and local development works seamlessly. Customizable modules and theming give us complete flexibility. Easy recommendation.',
  },
  {
    name: 'Daryl Benzel',
    role: 'Staff Software Engineer, Yext',
    avatar: 'DB',
    content: 'Zuplo gives us the flexibility to scale efficiently, ensures security and compliance, and reduces operational complexity so we can focus on building new capabilities.',
  },
  {
    name: 'Marc-André Dupéré',
    role: 'CFO, WorkJam',
    avatar: 'MD',
    content: 'The engineering team at WorkJam were adamant that we needed Zuplo as our API Management platform: the ease of use, programmability, native gitops support, and worldwide edge deployment made it a no-brainer.',
  },
  {
    name: 'Ryan Waites',
    role: 'Senior Director, Blockdaemon',
    avatar: 'RW',
    content: 'The move to Zuplo from our existing API Management vendor was easy, taking just over 2 months to switch mission critical systems, and we\'re saving over 70% on costs.',
  },
  {
    name: 'Tom Carden',
    role: 'Head of Engineering, Rewiring America',
    avatar: 'TC',
    content: 'Zuplo is the ultimate one-stop shop for all your API needs. With rate limiting, API key management, and documentation hosting, it saved us weeks of engineering time.',
  },
  {
    name: 'Ankush Agarwal',
    role: 'Chief Architect, Cocreate',
    avatar: 'AA',
    content: 'I have a very high bar when it comes to dev-tooling, and your product has exceeded my expectations. I have had countless "aha" moments while setting this up.',
  },
];

const Testimonials: React.FC = () => {
  return (
    <TestimonialsSection>
      <Container maxWidth="lg">
        <Typography
          variant="h3"
          component="h2"
          sx={{
            textAlign: 'center',
            mb: 2,
            fontWeight: 700,
            color: 'text.primary',
          }}
        >
          Hundreds of customers, from startups to enterprises trust Zuplo
        </Typography>

        <Typography
          variant="h6"
          sx={{
            textAlign: 'center',
            mb: 6,
            color: 'text.secondary',
            maxWidth: '600px',
            mx: 'auto',
          }}
        >
          See what our customers are saying about their experience with our platform
        </Typography>

        <Box sx={{ 
          display: 'grid', 
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1fr 1fr 1fr' }, 
          gap: 4 
        }}>
          {testimonials.map((testimonial, index) => (
            <Box key={index}>
              <TestimonialCard>
                <CardContent sx={{ p: 4 }}>
                  <Typography
                    variant="body1"
                    sx={{
                      mb: 3,
                      fontStyle: 'italic',
                      lineHeight: 1.6,
                      color: 'text.secondary',
                    }}
                  >
                    "{testimonial.content}"
                  </Typography>
                  
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Avatar
                      sx={{
                        bgcolor: 'primary.main',
                        mr: 2,
                        width: 48,
                        height: 48,
                        fontSize: '1.1rem',
                        fontWeight: 600,
                      }}
                    >
                      {testimonial.avatar}
                    </Avatar>
                    <Box>
                      <Typography
                        variant="subtitle1"
                        sx={{
                          fontWeight: 600,
                          color: 'text.primary',
                        }}
                      >
                        {testimonial.name}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          color: 'text.secondary',
                        }}
                      >
                        {testimonial.role}
                      </Typography>
                    </Box>
                  </Box>
                </CardContent>
              </TestimonialCard>
            </Grid>
          ))}
        </Grid>
      </Container>
    </TestimonialsSection>
  );
};

export default Testimonials;