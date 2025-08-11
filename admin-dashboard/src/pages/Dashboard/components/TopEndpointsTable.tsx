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
} from '@mui/material'

interface Endpoint {
  endpoint: string
  requests: number
  avg_response_time: number
}

interface TopEndpointsTableProps {
  endpoints: Endpoint[]
}

const TopEndpointsTable: React.FC<TopEndpointsTableProps> = ({ endpoints }) => {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Endpoint</TableCell>
            <TableCell align="right">Requests</TableCell>
            <TableCell align="right">Avg Response Time</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {endpoints.map((endpoint, index) => (
            <TableRow key={index}>
              <TableCell component="th" scope="row">
                <Chip
                  label={endpoint.endpoint}
                  variant="outlined"
                  size="small"
                  sx={{ fontFamily: 'monospace' }}
                />
              </TableCell>
              <TableCell align="right">{endpoint.requests.toLocaleString()}</TableCell>
              <TableCell align="right">{endpoint.avg_response_time}ms</TableCell>
            </TableRow>
          ))}
          {endpoints.length === 0 && (
            <TableRow>
              <TableCell colSpan={3} align="center">
                No data available
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default TopEndpointsTable