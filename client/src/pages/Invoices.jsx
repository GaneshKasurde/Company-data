import { useState } from 'react'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl, InputLabel,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, IconButton, Chip, CircularProgress, Alert, Snackbar,
} from '@mui/material'
import { Edit, Delete, Download, Print } from '@mui/icons-material'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'

const SERVICE_TYPES = [
  'Company Registration',
  'GST Registration',
  'PAN Application',
  'TAN Application',
  'DSC Processing',
  'DIN Processing',
  'Name Approval',
  'Accounting',
  'Tax Filing',
  'Compliance',
]

const statusColor = (status) => {
  switch (status) {
    case 'Draft': return 'default'
    case 'Sent': return 'info'
    case 'Paid': return 'success'
    case 'Cancelled': return 'error'
    default: return 'default'
  }
}

const genInvoiceNumber = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const seq = String(Math.floor(Math.random() * 999) + 1).padStart(3, '0')
  return `INV-${y}-${m}-${seq}`
}

const defaultForm = () => ({
  invoiceNumber: genInvoiceNumber(),
  invoiceDate: new Date().toISOString().split('T')[0],
  clientName: '',
  serviceType: '',
  amount: '',
  gstAmount: '',
  totalAmount: '',
  status: 'Draft',
})

export default function Invoices() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editRow, setEditRow] = useState(null)
  const [form, setForm] = useState(defaultForm())
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' })

  const amount = parseFloat(form.amount) || 0
  const gst = Math.round(amount * 0.18 * 100) / 100
  const total = amount + gst

  const { data: invoices, isLoading, error } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api('/invoices'),
  })

  const { data: clients } = useQuery({
    queryKey: ['invoice-clients'],
    queryFn: () => api('/companies'),
  })

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const isUpdate = !!data.id
      return isUpdate
        ? api(`/invoices/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
        : api('/invoices', { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      closeDialog()
      setToast({ open: true, message: editRow ? 'Invoice updated' : 'Invoice created', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/invoices/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      setDeleteTarget(null)
      setToast({ open: true, message: 'Invoice deleted', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const closeDialog = () => {
    setDialogOpen(false)
    setEditRow(null)
    setForm(defaultForm())
  }

  const openAdd = () => {
    setEditRow(null)
    setForm(defaultForm())
    setDialogOpen(true)
  }

  const openEdit = (row) => {
    setEditRow(row)
    setForm({
      invoiceNumber: row.invoiceNumber || '',
      invoiceDate: row.invoiceDate ? row.invoiceDate.split('T')[0] : '',
      clientName: row.clientName || '',
      serviceType: row.serviceType || '',
      amount: row.amount != null ? String(row.amount) : '',
      gstAmount: row.gstAmount != null ? String(row.gstAmount) : '',
      totalAmount: row.totalAmount != null ? String(row.totalAmount) : '',
      status: row.status || 'Draft',
    })
    setDialogOpen(true)
  }

  const handleSave = () => {
    const payload = {
      ...form,
      id: editRow?.id || editRow?._id,
      amount,
      gstAmount: gst,
      totalAmount: total,
    }
    saveMutation.mutate(payload)
  }

  const handleDownloadPDF = (row) => {
    const blob = new Blob([`Invoice #${row.invoiceNumber}\nClient: ${row.clientName}\nAmount: ${row.totalAmount}`], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `invoice-${row.invoiceNumber}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Invoices</Typography>
        <Button variant="contained" onClick={openAdd}>Generate Invoice</Button>
      </Box>

      {isLoading && <CircularProgress />}
      {error && <Alert severity="error">{error.message}</Alert>}

      {!isLoading && !error && (
        <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Invoice #', 'Date', 'Client Name', 'Service Type', 'Amount', 'GST', 'Total', 'Status', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {(!invoices || invoices.length === 0) ? (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 6, color: '#9ca3af' }}>No invoices found</TableCell>
                  </TableRow>
                ) : (
                  invoices.map((row) => (
                    <TableRow key={row.id || row._id} hover sx={{ '&:last-child td': { border: 0 } }}>
                      <TableCell>{row.invoiceNumber}</TableCell>
                      <TableCell>{row.invoiceDate?.split('T')[0]}</TableCell>
                      <TableCell>{row.clientName}</TableCell>
                      <TableCell>{row.serviceType}</TableCell>
                      <TableCell>{row.amount?.toFixed(2)}</TableCell>
                      <TableCell>{row.gstAmount?.toFixed(2)}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{row.totalAmount?.toFixed(2)}</TableCell>
                      <TableCell>
                        <Chip label={row.status} color={statusColor(row.status)} size="small" />
                      </TableCell>
                      <TableCell>
                        <IconButton size="small" onClick={() => openEdit(row)} color="primary"><Edit /></IconButton>
                        <IconButton size="small" onClick={() => setDeleteTarget(row)} color="error"><Delete /></IconButton>
                        <IconButton size="small" onClick={() => handleDownloadPDF(row)} color="default"><Download /></IconButton>
                        <IconButton size="small" onClick={() => window.print()} color="default"><Print /></IconButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editRow ? 'Edit Invoice' : 'Generate Invoice'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <TextField
              label="Invoice Number"
              size="small"
              value={form.invoiceNumber}
              InputProps={{ readOnly: true }}
            />
            <TextField
              label="Invoice Date"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={form.invoiceDate}
              onChange={(e) => setForm((f) => ({ ...f, invoiceDate: e.target.value }))}
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Client Name</InputLabel>
              <Select
                value={form.clientName}
                label="Client Name"
                onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))}
              >
                {(clients || []).map((c) => {
                  const cname = c.name || c.companyName || c.proposedName1;
                  return (
                    <MenuItem key={cname || c.id} value={cname}>{cname || c.name}</MenuItem>
                  );
                })}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel>Service Type</InputLabel>
              <Select
                value={form.serviceType}
                label="Service Type"
                onChange={(e) => setForm((f) => ({ ...f, serviceType: e.target.value }))}
              >
                {SERVICE_TYPES.map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Amount"
              type="number"
              size="small"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              inputProps={{ min: 0, step: 0.01 }}
            />
            <TextField
              label="GST (18%)"
              size="small"
              value={gst.toFixed(2)}
              InputProps={{ readOnly: true }}
            />
            <TextField
              label="Total Amount"
              size="small"
              value={total.toFixed(2)}
              InputProps={{ readOnly: true }}
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={form.status}
                label="Status"
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                {['Draft', 'Sent', 'Paid', 'Cancelled'].map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={!form.clientName || !form.serviceType || !form.amount || saveMutation.isPending}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          Delete invoice <strong>{deleteTarget?.invoiceNumber}</strong>? This cannot be undone.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => deleteMutation.mutate(deleteTarget.id || deleteTarget._id)}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((t) => ({ ...t, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
