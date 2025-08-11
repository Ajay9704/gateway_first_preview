import React, { useState } from 'react'
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  ButtonGroup,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Stack,
} from '@mui/material'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { format, subDays, subHours, subWeeks, subMonths, startOfDay, endOfDay } from 'date-fns'

export interface DateRange {
  startDate: Date
  endDate: Date
  label: string
}

interface DateRangeSelectorProps {
  value: DateRange
  onChange: (range: DateRange) => void
  onApply: () => void
  loading?: boolean
}

const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({
  value,
  onChange,
  onApply,
  loading = false,
}) => {
  const [mode, setMode] = useState<'preset' | 'custom'>('preset')
  const [granularity, setGranularity] = useState<'minute' | 'hour' | 'day'>('hour')

  const presetRanges = [
    {
      label: 'Last Hour',
      getValue: () => ({
        startDate: subHours(new Date(), 1),
        endDate: new Date(),
        label: 'Last Hour',
      }),
    },
    {
      label: 'Last 24 Hours',
      getValue: () => ({
        startDate: subDays(new Date(), 1),
        endDate: new Date(),
        label: 'Last 24 Hours',
      }),
    },
    {
      label: 'Last 7 Days',
      getValue: () => ({
        startDate: subWeeks(new Date(), 1),
        endDate: new Date(),
        label: 'Last 7 Days',
      }),
    },
    {
      label: 'Last 30 Days',
      getValue: () => ({
        startDate: subMonths(new Date(), 1),
        endDate: new Date(),
        label: 'Last 30 Days',
      }),
    },
    {
      label: 'Today',
      getValue: () => ({
        startDate: startOfDay(new Date()),
        endDate: endOfDay(new Date()),
        label: 'Today',
      }),
    },
    {
      label: 'Yesterday',
      getValue: () => {
        const yesterday = subDays(new Date(), 1)
        return {
          startDate: startOfDay(yesterday),
          endDate: endOfDay(yesterday),
          label: 'Yesterday',
        }
      },
    },
  ]

  const handlePresetSelect = (preset: typeof presetRanges[0]) => {
    const range = preset.getValue()
    onChange(range)
  }

  const handleCustomDateChange = (field: 'startDate' | 'endDate', date: Date | null) => {
    if (date) {
      onChange({
        ...value,
        [field]: date,
        label: 'Custom Range',
      })
    }
  }

  const getRecommendedGranularity = (range: DateRange): 'minute' | 'hour' | 'day' => {
    const diffHours = (range.endDate.getTime() - range.startDate.getTime()) / (1000 * 60 * 60)
    
    if (diffHours <= 2) return 'minute'
    if (diffHours <= 48) return 'hour'
    return 'day'
  }

  const formatDateRange = (range: DateRange): string => {
    const start = format(range.startDate, 'MMM dd, yyyy HH:mm')
    const end = format(range.endDate, 'MMM dd, yyyy HH:mm')
    return `${start} - ${end}`
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Date Range & Filters
        </Typography>

        <Box sx={{ mb: 3 }}>
          <ButtonGroup size="small" sx={{ mb: 2 }}>
            <Button
              variant={mode === 'preset' ? 'contained' : 'outlined'}
              onClick={() => setMode('preset')}
            >
              Preset Ranges
            </Button>
            <Button
              variant={mode === 'custom' ? 'contained' : 'outlined'}
              onClick={() => setMode('custom')}
            >
              Custom Range
            </Button>
          </ButtonGroup>

          {mode === 'preset' ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {presetRanges.map((preset) => (
                <Chip
                  key={preset.label}
                  label={preset.label}
                  onClick={() => handlePresetSelect(preset)}
                  color={value.label === preset.label ? 'primary' : 'default'}
                  variant={value.label === preset.label ? 'filled' : 'outlined'}
                  clickable
                />
              ))}
            </Stack>
          ) : (
            <LocalizationProvider dateAdapter={AdapterDateFns}>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <DatePicker
                  label="Start Date"
                  value={value.startDate}
                  onChange={(date) => handleCustomDateChange('startDate', date)}
                  slotProps={{
                    textField: { size: 'small', sx: { minWidth: 200 } }
                  }}
                />
                <DatePicker
                  label="End Date"
                  value={value.endDate}
                  onChange={(date) => handleCustomDateChange('endDate', date)}
                  slotProps={{
                    textField: { size: 'small', sx: { minWidth: 200 } }
                  }}
                />
              </Box>
            </LocalizationProvider>
          )}
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Granularity</InputLabel>
            <Select
              value={granularity}
              label="Granularity"
              onChange={(e) => setGranularity(e.target.value as any)}
            >
              <MenuItem value="minute">Per Minute</MenuItem>
              <MenuItem value="hour">Per Hour</MenuItem>
              <MenuItem value="day">Per Day</MenuItem>
            </Select>
          </FormControl>

          <Button
            variant="contained"
            onClick={onApply}
            disabled={loading}
            sx={{ minWidth: 100 }}
          >
            {loading ? 'Loading...' : 'Apply'}
          </Button>
        </Box>

        <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Selected Range:
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
            {formatDateRange(value)}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            Recommended granularity: {getRecommendedGranularity(value)}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  )
}

export default DateRangeSelector