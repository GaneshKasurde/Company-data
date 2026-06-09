import { useState, useMemo } from 'react'
import {
  Box, Paper, Table, TableContainer, TableHead, TableBody, TableRow, TableCell,
  TableSortLabel, TablePagination, TextField, InputAdornment, Button, CircularProgress,
  Typography,
} from '@mui/material'
import { Search, Download, Print } from '@mui/icons-material'

export default function DataTable({ columns, data = [], actions, loading, title = 'export', onRowClick }) {
  const [search, setSearch] = useState('')
  const [orderBy, setOrderBy] = useState('')
  const [orderDir, setOrderDir] = useState('asc')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  const filtered = useMemo(() => {
    if (!search) return data
    const q = search.toLowerCase()
    return data.filter((row) =>
      columns.some((col) => {
        const val = col.render ? col.render(row[col.key], row) : row[col.key]
        return String(val ?? '').toLowerCase().includes(q)
      })
    )
  }, [data, search, columns])

  const sorted = useMemo(() => {
    if (!orderBy) return filtered
    return [...filtered].sort((a, b) => {
      const aVal = a[orderBy] ?? ''
      const bVal = b[orderBy] ?? ''
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal))
      return orderDir === 'asc' ? cmp : -cmp
    })
  }, [filtered, orderBy, orderDir])

  const paged = rowsPerPage > 0 ? sorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) : sorted

  const handleSort = (key) => {
    if (orderBy === key) setOrderDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setOrderBy(key); setOrderDir('asc') }
    setPage(0)
  }

  const exportCSV = () => {
    const BOM = '\uFEFF'
    const headers = columns.map((c) => c.label).join(',')
    const rows = sorted.map((row) =>
      columns.map((col) => {
        const val = col.render ? col.render(row[col.key], row) : row[col.key]
        return `"${String(val ?? '').replace(/"/g, '""')}"`
      }).join(',')
    ).join('\n')
    const blob = new Blob([BOM + headers + '\n' + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = title + '.csv'
    a.click(); URL.revokeObjectURL(url)
  }

  const exportPDF = () => {
    const w = window.open('', '_blank')
    w.document.write(`
      <html><head><title>${title}</title>
      <style>
        body { font-family: Inter, Arial, sans-serif; padding: 40px; background: #fff; }
        h2 { font-size: 22px; font-weight: 700; margin-bottom: 20px; color: #1A202C; }
        table { border-collapse: collapse; width: 100%; font-size: 13px; }
        th { background: #F8FAFC; padding: 10px 12px; text-align: left; font-weight: 600; color: #A0AEC0; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em; border-bottom: 2px solid #E2E8F0; }
        td { padding: 10px 12px; border-bottom: 1px solid #F1F5F9; color: #4A5568; }
        tr:hover td { background: #F8FAFC; }
      </style></head>
      <body><h2>${title}</h2>
      <table><thead><tr>${columns.map((c) => '<th>' + c.label + '</th>').join('')}</tr></thead>
      <tbody>${sorted.map((row) => '<tr>' + columns.map((col) => {
        const val = col.render ? col.render(row[col.key], row) : row[col.key]
        return '<td>' + (val ?? '') + '</td>'
      }).join('') + '</tr>').join('')}</tbody></table>
      <script>window.print()</script></body></html>
    `)
    w.document.close()
  }

  return (
    <Paper sx={{ borderRadius: 4, overflow: 'hidden', boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
      {/* Toolbar */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, flexWrap: 'wrap' }}>
        <TextField
          placeholder="Search..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0) }}
          size="small"
          sx={{ maxWidth: 280 }}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><Search sx={{ color: '#A0AEC0', fontSize: 20 }} /></InputAdornment>,
              sx: { borderRadius: '50px', background: '#F8FAFC', height: 40, fontSize: '0.85rem', '& fieldset': { border: 'none' } },
            },
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Button size="small" variant="outlined" startIcon={<Download />} onClick={exportCSV} sx={{ borderRadius: '50px', height: 36 }}>
          Excel
        </Button>
        <Button size="small" variant="outlined" startIcon={<Print />} onClick={exportPDF} sx={{ borderRadius: '50px', height: 36 }}>
          PDF
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : sorted.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="body1" color="text.secondary">No data found</Typography>
        </Box>
      ) : (
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                {columns.map((col) => (
                  <TableCell key={col.key} sx={{ fontWeight: 600, fontSize: '0.7rem', color: '#A0AEC0', textTransform: 'uppercase', letterSpacing: '0.06em', background: '#F8FAFC', borderBottom: 'none' }}>
                    {col.sortable !== false ? (
                      <TableSortLabel active={orderBy === col.key} direction={orderBy === col.key ? orderDir : 'asc'} onClick={() => handleSort(col.key)}>
                        {col.label}
                      </TableSortLabel>
                    ) : col.label}
                  </TableCell>
                ))}
                {actions && <TableCell sx={{ width: 120, background: '#F8FAFC', borderBottom: 'none' }}>Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {paged.map((row, idx) => (
                <TableRow
                  key={row.id || row._id || idx}
                  hover
                  onClick={() => onRowClick?.(row)}
                  sx={{ cursor: onRowClick ? 'pointer' : 'default', '&:last-child .MuiTableCell-root': { borderBottom: 'none' } }}
                >
                  {columns.map((col) => (
                    <TableCell key={col.key}>
                      {col.render ? col.render(row[col.key], row) : row[col.key] ?? '-'}
                    </TableCell>
                  ))}
                  {actions && (
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }} onClick={(e) => e.stopPropagation()}>
                        {actions.map((action, i) => (
                          <Button
                            key={i}
                            size="small"
                            color={action.color || 'primary'}
                            startIcon={action.icon}
                            onClick={() => action.onClick(row)}
                            sx={{ minWidth: 32, height: 32, borderRadius: 2, p: '4px 8px', fontSize: '0.75rem', boxShadow: 'none', '&:hover': { boxShadow: 'none' } }}
                          >
                            {action.label}
                          </Button>
                        ))}
                      </Box>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <TablePagination
        component="div"
        count={sorted.length}
        page={page}
        onPageChange={(_, p) => setPage(p)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
        rowsPerPageOptions={[5, 10, 25, 50, { label: 'All', value: -1 }]}
        sx={{ borderTop: '1px solid #F1F5F9', '& .MuiTablePagination-toolbar': { minHeight: 52 } }}
      />
    </Paper>
  )
}
