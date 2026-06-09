import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  TextField,
  CircularProgress,
  Alert,
} from '@mui/material'
import {
  BarChart,
  People,
  Assignment,
  Folder,
  Verified,
  Payment,
  Group,
  Refresh,
  Download,
} from '@mui/icons-material'
import { api } from '../api/client'

const reportTypes = [
  { key: 'leads', label: 'Lead Report', icon: <People /> },
  { key: 'clients', label: 'Client Report', icon: <Assignment /> },
  { key: 'services', label: 'Service Report', icon: <BarChart /> },
  { key: 'kyc', label: 'KYC Pending Report', icon: <Folder /> },
  { key: 'verification', label: 'Verification Report', icon: <Verified /> },
  { key: 'payments', label: 'Payment Report', icon: <Payment /> },
  { key: 'team', label: 'Team Performance Report', icon: <Group /> },
]

export default function Reports() {
  const { enqueueSnackbar } = useSnackbar()
  const [selectedReport, setSelectedReport] = useState(null)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const queryParams = new URLSearchParams()
  if (fromDate) queryParams.set('from', fromDate)
  if (toDate) queryParams.set('to', toDate)
  const qs = queryParams.toString()

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['reports', selectedReport, fromDate, toDate],
    queryFn: () => api(`/reports/${selectedReport}${qs ? `?${qs}` : ''}`),
    enabled: !!selectedReport,
  })

  const handleRefresh = () => {
    if (selectedReport) refetch()
  }

  const rows = Array.isArray(data) ? data : data?.data || data?.records || []

  const exportCSV = () => {
    if (!rows.length) {
      enqueueSnackbar('No data to export', { variant: 'warning' })
      return
    }
    const keys = Object.keys(rows[0])
    const headers = keys.join(',')
    const csvRows = rows.map((row) =>
      keys.map((k) => {
        const val = row[k]
        const str = val == null ? '' : String(val)
        return str.includes(',') || str.includes('"') || str.includes('\n')
          ? `"${str.replace(/"/g, '""')}"`
          : str
      }).join(',')
    )
    const csv = [headers, ...csvRows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${selectedReport}-report.csv`
    a.click()
    URL.revokeObjectURL(url)
    enqueueSnackbar('CSV exported successfully', { variant: 'success' })
  }

  const columns =
    rows.length > 0
      ? Object.keys(rows[0]).map((k) => ({
          key: k,
          label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        }))
      : []

  return (
    <Box sx={{ display: 'flex', gap: 3, height: 'calc(100vh - 120px)' }}>
      <Paper sx={{ width: 240, flexShrink: 0, overflow: 'auto', p: 2, borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
          Report Types
        </Typography>
        <List dense>
          {reportTypes.map((r) => (
            <ListItemButton
              key={r.key}
              selected={selectedReport === r.key}
              onClick={() => setSelectedReport(r.key)}
              sx={{ borderRadius: 1, mb: 0.5 }}
            >
              <ListItemIcon sx={{ minWidth: 36 }}>{r.icon}</ListItemIcon>
              <ListItemText primary={r.label} primaryTypographyProps={{ fontSize: 13 }} />
            </ListItemButton>
          ))}
        </List>
      </Paper>

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {selectedReport ? (
          <Box>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
              {reportTypes.find((r) => r.key === selectedReport)?.label}
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
              <TextField
                label="From Date"
                type="date"
                size="small"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="To Date"
                type="date"
                size="small"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <Button
                variant="contained"
                size="small"
                startIcon={<Refresh />}
                onClick={handleRefresh}
                disabled={isLoading}
              >
                Refresh
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<Download />}
                onClick={exportCSV}
                disabled={!rows.length}
              >
                Export CSV
              </Button>
            </Box>

            {isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress />
              </Box>
            ) : isError ? (
              <Alert severity="error">{error?.message || 'Failed to load report'}</Alert>
            ) : rows.length === 0 ? (
              <Alert severity="info">No data found for this report</Alert>
            ) : (
              <TableContainer component={Paper} sx={{ maxHeight: 500, borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      {columns.map((col) => (
                        <TableCell key={col.key} sx={{ fontWeight: 600, bgcolor: '#f9fafb', whiteSpace: 'nowrap' }}>
                          {col.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row, i) => (
                      <TableRow key={row.id || i} hover>
                        {columns.map((col) => (
                          <TableCell key={col.key} sx={{ whiteSpace: 'nowrap' }}>
                            {row[col.key] != null ? String(row[col.key]) : '-'}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'text.secondary' }}>
            <Typography variant="body1">Select a report type from the left panel</Typography>
          </Box>
        )}
      </Box>
    </Box>
  )
}
