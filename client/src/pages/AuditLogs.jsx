import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Box, Typography, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TablePagination,
  TextField, MenuItem, Button, CircularProgress, Alert,
} from '@mui/material'
import { Download } from '@mui/icons-material'
import { api } from '../api/client'

const actionOptions = ['', 'CREATE', 'UPDATE', 'DELETE']
const entityOptions = ['', 'Lead', 'Client', 'Company', 'Director', 'Shareholder', 'Invoice', 'Payment', 'User', 'Role', 'PAN', 'TAN', 'GST']

export default function AuditLogs() {
  const [actionFilter, setActionFilter] = useState('')
  const [entityFilter, setEntityFilter] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)

  const { data: logs = [], isLoading, error } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => api('/audit'),
  })

  const filtered = useMemo(() => {
    let result = logs
    if (actionFilter) result = result.filter((r) => r.action === actionFilter)
    if (entityFilter) result = result.filter((r) => r.entity === entityFilter)
    if (search) {
      const q = search.toLowerCase()
      result = result.filter((r) =>
        [r.timestamp, r.action, r.entity, r.entityId, r.user, typeof r.details === 'string' ? r.details : JSON.stringify(r.details)].some(
          (v) => v != null && String(v).toLowerCase().includes(q)
        )
      )
    }
    return result
  }, [logs, actionFilter, entityFilter, search])

  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    const aTime = a.timestamp ? new Date(a.timestamp).getTime() : 0
    const bTime = b.timestamp ? new Date(b.timestamp).getTime() : 0
    return bTime - aTime
  }), [filtered])

  const paged = sorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  const exportCSV = () => {
    const headers = 'Timestamp,Action,Entity,Entity ID,User,Details'
    const rows = sorted.map((row) =>
      [row.timestamp, row.action, row.entity, row.entityId, row.user, row.details]
        .map((val) => {
          const str = val == null ? '' : String(val)
          return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str
        }).join(',')
    )
    const csv = [headers, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Audit Logs</Typography>
        <Button variant="outlined" startIcon={<Download />} onClick={exportCSV} disabled={sorted.length === 0}>
          Export CSV
        </Button>
      </Box>

      {isLoading && <CircularProgress />}
      {error && <Alert severity="error">{error.message}</Alert>}

      {!isLoading && !error && (
        <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Search..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0) }}
              sx={{ minWidth: 220 }}
            />
            <TextField
              size="small"
              label="Action"
              select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setPage(0) }}
              sx={{ minWidth: 140 }}
            >
              {actionOptions.map((opt) => (
                <MenuItem key={opt} value={opt}>{opt || 'All Actions'}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Entity"
              select
              value={entityFilter}
              onChange={(e) => { setEntityFilter(e.target.value); setPage(0) }}
              sx={{ minWidth: 160 }}
            >
              {entityOptions.map((opt) => (
                <MenuItem key={opt} value={opt}>{opt || 'All Entities'}</MenuItem>
              ))}
            </TextField>
            <Box sx={{ flex: 1 }} />
            <Typography variant="body2" color="text.secondary">
              {sorted.length} record{sorted.length !== 1 ? 's' : ''}
            </Typography>
          </Box>
          <TableContainer sx={{ maxHeight: 600 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  {['Timestamp', 'Action', 'Entity', 'Entity ID', 'User', 'Details'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {paged.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 6, color: '#9ca3af' }}>
                      No audit logs found
                    </TableCell>
                  </TableRow>
                ) : (
                  paged.map((row, i) => (
                    <TableRow key={row.id || row._id || i} hover sx={{ '&:last-child td': { border: 0 } }}>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {row.timestamp ? new Date(row.timestamp).toLocaleString() : '-'}
                      </TableCell>
                      <TableCell>{row.action || '-'}</TableCell>
                      <TableCell>{row.entity || '-'}</TableCell>
                      <TableCell>{row.entityId || '-'}</TableCell>
                      <TableCell>{row.user || '-'}</TableCell>
                      <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {row.details ? (typeof row.details === 'string' ? row.details : JSON.stringify(row.details)) : '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={sorted.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </Paper>
      )}
    </Box>
  )
}
