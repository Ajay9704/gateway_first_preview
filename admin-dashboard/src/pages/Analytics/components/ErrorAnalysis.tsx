import React from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Box,
  CircularProgress,
  Typography,
} from '@mui/material'

interface ErrorAnalysisProps {
  data: any
  loading: boolean
}

const getStatusColor = (status: number) => {
  if (status >= 400 && status < 500) return 'warning'
  if (status >= 500) return 'error'
  return 'default'
}

const ErrorAnalysis: React.FC<ErrorAnalysisProps> = ({ data, loading }) => {
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={200}>
        <CircularProgress />
      </Box>
    )
  }

  if (!data || !data.errors || data.errors.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={200}>
        <Typography variant="body2" color="text.secondary">
          No error data available
        </Typography>
      </Box>
    )
  }

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Status Code</TableCell>
            <TableCell>Error Message</TableCell>
            <TableCell align="right">Count</TableCell>
            <TableCell align="right">Percentage</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {data.errors.map((error: any, index: number) => (
            <TableRow key={index}>
              <TableCell>
                <Chip
                  label={error.status_code}
                  color={getStatusColor(error.status_code) as any}
                  size="small"
                />
              </TableCell>
              <TableCell>
                <Typography variant="body2">
                  {error.message || 'Unknown error'}
                </Typography>
              </TableCell>
              <TableCell align="right">
                {error.count.toLocaleString()}
              </TableCell>
              <TableCell align="right">
                {((error.count / data.total_errors) * 100).toFixed(1)}%
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default ErrorAnalysis