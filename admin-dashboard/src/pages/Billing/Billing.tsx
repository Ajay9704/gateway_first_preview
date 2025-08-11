import React, { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  Tabs,
  Tab,
  Alert,
  LinearProgress,
} from '@mui/material'
import {
  AttachMoney as MoneyIcon,
  Receipt as ReceiptIcon,
  TrendingUp as TrendingUpIcon,
  CreditCard as CreditCardIcon,
  Download as DownloadIcon,
} from '@mui/icons-material'
import { useQuery } from '@tanstack/react-query'

interface BillingData {
  current_period: {
    start_date: string
    end_date: string
    total_requests: number
    billable_requests: number
    cost: number
    plan: string
  }
  usage_by_tenant: Array<{
    tenant_id: number
    tenant_name: string
    requests: number
    cost: number
    plan: string
  }>
  recent_invoices: Array<{
    id: string
    date: string
    amount: number
    status: string
    tenant_name: string
  }>
  revenue_metrics: {
    monthly_revenue: number
    growth_rate: number
    total_customers: number
    churn_rate: number
  }
}

const Billing: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0)

  const { data: billingData, isLoading, error } = useQuery({
    queryKey: ['billing-data'],
    queryFn: async (): Promise<BillingData> => {
      // Mock data for now
      return {
        current_period: {
          start_date: '2024-01-01',
          end_date: '2024-01-31',
          total_requests: 125000,
          billable_requests: 100000,
          cost: 250.00,
          plan: 'Professional',
        },
        usage_by_tenant: [
          {
            tenant_id: 1,
            tenant_name: 'Acme Corp',
            requests: 45000,
            cost: 112.50,
            plan: 'Professional',
          },
          {
            tenant_id: 2,
            tenant_name: 'TechStart Inc',
            requests: 35000,
            cost: 87.50,
            plan: 'Starter',
          },
          {
            tenant_id: 3,
            tenant_name: 'Enterprise Co',
            requests: 20000,
            cost: 50.00,
            plan: 'Basic',
          },
        ],
        recent_invoices: [
          {
            id: 'INV-2024-001',
            date: '2024-01-01',
            amount: 250.00,
            status: 'paid',
            tenant_name: 'Acme Corp',
          },
          {
            id: 'INV-2024-002',
            date: '2024-01-01',
            amount: 150.00,
            status: 'pending',
            tenant_name: 'TechStart Inc',
          },
          {
            id: 'INV-2024-003',
            date: '2024-01-01',
            amount: 75.00,
            status: 'overdue',
            tenant_name: 'Enterprise Co',
          },
        ],
        revenue_metrics: {
          monthly_revenue: 12500.00,
          growth_rate: 15.5,
          total_customers: 45,
          churn_rate: 2.1,
        },
      }
    },
  })

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'success'
      case 'pending': return 'warning'
      case 'overdue': return 'error'
      default: return 'default'
    }
  }

  const getPlanColor = (plan: string) => {
    switch (plan) {
      case 'Enterprise': return 'error'
      case 'Professional': return 'primary'
      case 'Starter': return 'info'
      case 'Basic': return 'default'
      default: return 'default'
    }
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        Failed to load billing data. Please try again.
      </Alert>
    )
  }

  if (isLoading) {
    return <LinearProgress />
  }

  const tabContent = [
    // Overview Tab
    <Box key="overview">
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <MoneyIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Monthly Revenue</Typography>
              </Box>
              <Typography variant="h4" color="primary">
                ${billingData?.revenue_metrics.monthly_revenue.toLocaleString()}
              </Typography>
              <Typography variant="body2" color="success.main">
                +{billingData?.revenue_metrics.growth_rate}% from last month
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <TrendingUpIcon color="info" sx={{ mr: 1 }} />
                <Typography variant="h6">Total Customers</Typography>
              </Box>
              <Typography variant="h4" color="info.main">
                {billingData?.revenue_metrics.total_customers}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Active subscriptions
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <ReceiptIcon color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Churn Rate</Typography>
              </Box>
              <Typography variant="h4" color="warning.main">
                {billingData?.revenue_metrics.churn_rate}%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Monthly churn
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <CreditCardIcon color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Current Period</Typography>
              </Box>
              <Typography variant="h4" color="success.main">
                ${billingData?.current_period.cost}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {billingData?.current_period.billable_requests.toLocaleString()} requests
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Usage by Tenant
              </Typography>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Tenant</TableCell>
                      <TableCell>Plan</TableCell>
                      <TableCell align="right">Requests</TableCell>
                      <TableCell align="right">Cost</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {billingData?.usage_by_tenant.map((tenant) => (
                      <TableRow key={tenant.tenant_id}>
                        <TableCell>{tenant.tenant_name}</TableCell>
                        <TableCell>
                          <Chip
                            label={tenant.plan}
                            color={getPlanColor(tenant.plan) as any}
                            size="small"
                          />
                        </TableCell>
                        <TableCell align="right">
                          {tenant.requests.toLocaleString()}
                        </TableCell>
                        <TableCell align="right">
                          ${tenant.cost.toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Current Period Details
              </Typography>
              <Box sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Period</Typography>
                  <Typography variant="body2">
                    {new Date(billingData?.current_period.start_date || '').toLocaleDateString()} - 
                    {new Date(billingData?.current_period.end_date || '').toLocaleDateString()}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Total Requests</Typography>
                  <Typography variant="body2">
                    {billingData?.current_period.total_requests.toLocaleString()}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Billable Requests</Typography>
                  <Typography variant="body2">
                    {billingData?.current_period.billable_requests.toLocaleString()}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="body2">Plan</Typography>
                  <Chip
                    label={billingData?.current_period.plan}
                    color="primary"
                    size="small"
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                  <Typography variant="body1">Total Cost</Typography>
                  <Typography variant="body1" color="primary">
                    ${billingData?.current_period.cost.toFixed(2)}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>,

    // Invoices Tab
    <Box key="invoices">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6">Recent Invoices</Typography>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
        >
          Export All
        </Button>
      </Box>
      
      <Card>
        <CardContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Invoice ID</TableCell>
                  <TableCell>Tenant</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {billingData?.recent_invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>
                      {invoice.id}
                    </TableCell>
                    <TableCell>{invoice.tenant_name}</TableCell>
                    <TableCell>
                      {new Date(invoice.date).toLocaleDateString()}
                    </TableCell>
                    <TableCell align="right">
                      ${invoice.amount.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={invoice.status}
                        color={getStatusColor(invoice.status) as any}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        startIcon={<DownloadIcon />}
                      >
                        Download
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Box>,
  ]

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Billing & Revenue
      </Typography>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Overview" />
          <Tab label="Invoices" />
        </Tabs>
      </Paper>

      <Box sx={{ mt: 3 }}>
        {tabContent[activeTab]}
      </Box>
    </Box>
  )
}

export default Billing