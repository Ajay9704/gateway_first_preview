import React, { useState } from 'react'
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  TextField,
  Alert,
  LinearProgress,
  Chip,
  Stack,
} from '@mui/material'
import {
  Download as DownloadIcon,
  PictureAsPdf as PdfIcon,
  TableChart as CsvIcon,
  Email as EmailIcon,
} from '@mui/icons-material'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { format } from 'date-fns'
import { analyticsService } from '../../../services/analyticsService'

interface ReportConfig {
  format: 'csv' | 'pdf'
  startDate: Date
  endDate: Date
  includeMetrics: string[]
  groupBy: 'hour' | 'day' | 'week'
  tenantId?: string
  emailTo?: string
}

interface ReportExporterProps {
  tenantId?: string
}

const ReportExporter: React.FC<ReportExporterProps> = ({ tenantId }) => {
  const [config, setConfig] = useState<ReportConfig>({
    format: 'csv',
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
    endDate: new Date(),
    includeMetrics: ['requests', 'errors', 'response_time'],
    groupBy: 'day',
    tenantId,
  })
  const [isExporting, setIsExporting] = useState(false)
  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error' | null
    message: string
  }>({ type: null, message: '' })

  const availableMetrics = [
    { id: 'requests', label: 'Request Count' },
    { id: 'errors', label: 'Error Count' },
    { id: 'response_time', label: 'Response Time' },
    { id: 'bandwidth', label: 'Bandwidth Usage' },
    { id: 'unique_users', label: 'Unique Users' },
    { id: 'top_endpoints', label: 'Top Endpoints' },
    { id: 'error_breakdown', label: 'Error Breakdown' },
    { id: 'geographic_data', label: 'Geographic Data' },
  ]

  const handleMetricToggle = (metricId: string) => {
    setConfig(prev => ({
      ...prev,
      includeMetrics: prev.includeMetrics.includes(metricId)
        ? prev.includeMetrics.filter(id => id !== metricId)
        : [...prev.includeMetrics, metricId],
    }))
  }

  const handleExport = async (deliveryMethod: 'download' | 'email' = 'download') => {
    if (config.includeMetrics.length === 0) {
      setExportStatus({
        type: 'error',
        message: 'Please select at least one metric to include in the report.',
      })
      return
    }

    if (deliveryMethod === 'email' && !config.emailTo) {
      setExportStatus({
        type: 'error',
        message: 'Please provide an email address for delivery.',
      })
      return
    }

    setIsExporting(true)
    setExportStatus({ type: null, message: '' })

    try {
      const reportData = {
        ...config,
        startDate: config.startDate.toISOString(),
        endDate: config.endDate.toISOString(),
        deliveryMethod,
      }

      if (deliveryMethod === 'download') {
        const blob = await analyticsService.exportReport(
          reportData.startDate,
          reportData.endDate,
          config.format,
          {
            includeMetrics: config.includeMetrics,
            groupBy: config.groupBy,
            tenantId: config.tenantId,
          }
        )

        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.style.display = 'none'
        a.href = url
        a.download = `analytics-report-${format(config.startDate, 'yyyy-MM-dd')}-to-${format(config.endDate, 'yyyy-MM-dd')}.${config.format}`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)

        setExportStatus({
          type: 'success',
          message: 'Report downloaded successfully!',
        })
      } else {
        await analyticsService.emailReport(reportData)
        setExportStatus({
          type: 'success',
          message: `Report sent to ${config.emailTo} successfully!`,
        })
      }
    } catch (error) {
      console.error('Export failed:', error)
      setExportStatus({
        type: 'error',
        message: 'Failed to export report. Please try again.',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const getEstimatedSize = (): string => {
    const days = Math.ceil((config.endDate.getTime() - config.startDate.getTime()) / (1000 * 60 * 60 * 24))
    const metricsCount = config.includeMetrics.length
    const estimatedRows = days * 24 * metricsCount // Rough estimate
    
    if (config.format === 'csv') {
      return `~${Math.ceil(estimatedRows / 1000)}KB`
    } else {
      return `~${Math.ceil(estimatedRows / 100)}KB`
    }
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Export Analytics Report
        </Typography>

        <Box sx={{ mb: 3 }}>
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
              <DatePicker
                label="Start Date"
                value={config.startDate}
                onChange={(date) => date && setConfig(prev => ({ ...prev, startDate: date }))}
                slotProps={{
                  textField: { size: 'small', sx: { minWidth: 150 } }
                }}
              />
              <DatePicker
                label="End Date"
                value={config.endDate}
                onChange={(date) => date && setConfig(prev => ({ ...prev, endDate: date }))}
                slotProps={{
                  textField: { size: 'small', sx: { minWidth: 150 } }
                }}
              />
            </Box>
          </LocalizationProvider>

          <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Format</InputLabel>
              <Select
                value={config.format}
                label="Format"
                onChange={(e) => setConfig(prev => ({ ...prev, format: e.target.value as any }))}
              >
                <MenuItem value="csv">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CsvIcon fontSize="small" />
                    CSV
                  </Box>
                </MenuItem>
                <MenuItem value="pdf">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PdfIcon fontSize="small" />
                    PDF
                  </Box>
                </MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Group By</InputLabel>
              <Select
                value={config.groupBy}
                label="Group By"
                onChange={(e) => setConfig(prev => ({ ...prev, groupBy: e.target.value as any }))}
              >
                <MenuItem value="hour">Hour</MenuItem>
                <MenuItem value="day">Day</MenuItem>
                <MenuItem value="week">Week</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </Box>

        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" gutterBottom>
            Include Metrics:
          </Typography>
          <FormGroup>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {availableMetrics.map((metric) => (
                <FormControlLabel
                  key={metric.id}
                  control={
                    <Checkbox
                      checked={config.includeMetrics.includes(metric.id)}
                      onChange={() => handleMetricToggle(metric.id)}
                      size="small"
                    />
                  }
                  label={metric.label}
                  sx={{ mr: 2 }}
                />
              ))}
            </Box>
          </FormGroup>
        </Box>

        <Box sx={{ mb: 3 }}>
          <TextField
            label="Email To (optional)"
            value={config.emailTo || ''}
            onChange={(e) => setConfig(prev => ({ ...prev, emailTo: e.target.value }))}
            size="small"
            fullWidth
            placeholder="user@example.com"
            helperText="Leave empty to download directly"
          />
        </Box>

        <Box sx={{ mb: 2 }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip
              label={`${config.includeMetrics.length} metrics selected`}
              size="small"
              color={config.includeMetrics.length > 0 ? 'primary' : 'default'}
            />
            <Chip
              label={`Estimated size: ${getEstimatedSize()}`}
              size="small"
              variant="outlined"
            />
            <Chip
              label={`${Math.ceil((config.endDate.getTime() - config.startDate.getTime()) / (1000 * 60 * 60 * 24))} days`}
              size="small"
              variant="outlined"
            />
          </Stack>
        </Box>

        {exportStatus.type && (
          <Alert severity={exportStatus.type} sx={{ mb: 2 }}>
            {exportStatus.message}
          </Alert>
        )}

        {isExporting && <LinearProgress sx={{ mb: 2 }} />}

        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="contained"
            startIcon={<DownloadIcon />}
            onClick={() => handleExport('download')}
            disabled={isExporting || config.includeMetrics.length === 0}
          >
            Download Report
          </Button>

          <Button
            variant="outlined"
            startIcon={<EmailIcon />}
            onClick={() => handleExport('email')}
            disabled={isExporting || config.includeMetrics.length === 0 || !config.emailTo}
          >
            Email Report
          </Button>
        </Box>
      </CardContent>
    </Card>
  )
}

export default ReportExporter