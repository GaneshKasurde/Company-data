import { useState } from 'react'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl, InputLabel,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, IconButton, Chip, CircularProgress, Alert, Snackbar,
} from '@mui/material'
import { Edit, Delete } from '@mui/icons-material'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'

const statusColor = (status) => {
  switch (status) {
    case 'Pending': return 'warning'
    case 'Partial': return 'info'
    case 'Paid': return 'success'
    case 'Refunded': return 'error'
    default: return 'default'
  }
}

const genPaymentId = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const seq = String(Math.floor(Math.random() * 999) + 1).padStart(3, '0')
  return `PAY-${y}${m}-${seq}`
}

const defaultForm = () => ({
  paymentId: genPaymentId(),
  invoiceNumber: '',
  amountPaid: '',
  balanceAmount: '',
  paymentMethod: 'Bank Transfer',
  paymentDate: new Date().toISOString().split('T')[0],
  status: 'Pending',
})

export default function Payments() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editRow, setEditRow] = useState(null)
  const [form, setForm] = useState(defaultForm())
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' })
  const [invoiceTotal, setInvoiceTotal] = useState(0)

  const amountPaid = parseFloat(form.amountPaid) || 0
  const computedBalance = Math.max(0, invoiceTotal - amountPaid)

  const { data: payments, isLoading, error } = useQuery({
    queryKey: ['payments'],
    queryFn: () => api('/payments'),
  })

  const { data: invoices } = useQuery({
    queryKey: ['payment-invoices'],
    queryFn: () => api('/invoices'),
  })

  const unpaidInvoices = (invoices || []).filter(
    (inv) => inv.status !== 'Paid' && inv.status !== 'Cancelled'
  )

  const handleInvoiceChange = (invNum) => {
    setForm((f) => ({ ...f, invoiceNumber: invNum, amountPaid: '', balanceAmount: '' }))
    const inv = (invoices || []).find((i) => i.invoiceNumber === invNum)
    setInvoiceTotal(inv ? inv.totalAmount : 0)
  }

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const isUpdate = !!data.id
      return isUpdate
        ? api(`/payments/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
        : api('/payments', { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      closeDialog()
      setToast({ open: true, message: editRow ? 'Payment updated' : 'Payment recorded', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/payments/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      setDeleteTarget(null)
      setToast({ open: true, message: 'Payment deleted', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const closeDialog = () => {
    setDialogOpen(false)
    setEditRow(null)
    setForm(defaultForm())
    setInvoiceTotal(0)
  }

  const openAdd = () => {
    setEditRow(null)
    setForm(defaultForm())
    setInvoiceTotal(0)
    setDialogOpen(true)
  }

  const openEdit = (row) => {
    setEditRow(row)
    const inv = (invoices || []).find((i) => i.invoiceNumber === row.invoiceNumber)
    setInvoiceTotal(inv ? inv.totalAmount : 0)
    setForm({
      paymentId: row.paymentId || '',
      invoiceNumber: row.invoiceNumber || '',
      amountPaid: row.amountPaid != null ? String(row.amountPaid) : '',
      balanceAmount: row.balanceAmount != null ? String(row.balanceAmount) : '',
      paymentMethod: row.paymentMethod || 'Bank Transfer',
      paymentDate: row.paymentDate ? row.paymentDate.split('T')[0] : '',
      status: row.status || 'Pending',
    })
    setDialogOpen(true)
  }

  const handleSave = () => {
    const payload = {
      ...form,
      id: editRow?.id,
      amountPaid,
      balanceAmount: computedBalance,
    }
    saveMutation.mutate(payload)
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Payments</Typography>
        <Button variant="contained" onClick={openAdd}>Record Payment</Button>
      </Box>

      {isLoading && <CircularProgress />}
      {error && <Alert severity="error">{error.message}</Alert>}

      {!isLoading && !error && (
        <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Payment ID', 'Invoice #', 'Amount Paid', 'Balance', 'Method', 'Date', 'Status', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {(!payments || payments.length === 0) ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 6, color: '#9ca3af' }}>No payments found</TableCell>
                  </TableRow>
                ) : (
                  payments.map((row) => (
                    <TableRow key={row.id} hover sx={{ '&:last-child td': { border: 0 } }}>
                      <TableCell sx={{ fontWeight: 600 }}>{row.paymentId}</TableCell>
                      <TableCell>{row.invoiceNumber}</TableCell>
                      <TableCell>{row.amountPaid?.toFixed(2)}</TableCell>
                      <TableCell>{row.balanceAmount?.toFixed(2)}</TableCell>
                      <TableCell>{row.paymentMethod}</TableCell>
                      <TableCell>{row.paymentDate?.split('T')[0]}</TableCell>
                      <TableCell>
                        <Chip label={row.status} color={statusColor(row.status)} size="small" />
                      </TableCell>
                      <TableCell>
                        <IconButton size="small" onClick={() => openEdit(row)} color="primary"><Edit /></IconButton>
                        <IconButton size="small" onClick={() => setDeleteTarget(row)} color="error"><Delete /></IconButton>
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
        <DialogTitle sx={{ fontWeight: 700 }}>{editRow ? 'Edit Payment' : 'Record Payment'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <TextField
              label="Payment ID"
              size="small"
              value={form.paymentId}
              InputProps={{ readOnly: true }}
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Invoice Number</InputLabel>
              <Select
                value={form.invoiceNumber}
                label="Invoice Number"
                onChange={(e) => handleInvoiceChange(e.target.value)}
              >
                {unpaidInvoices.map((inv) => (
                  <MenuItem key={inv.id} value={inv.invoiceNumber}>
                    {inv.invoiceNumber} - {inv.clientName} (Total: {inv.totalAmount?.toFixed(2)})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Amount Paid"
              type="number"
              size="small"
              value={form.amountPaid}
              onChange={(e) => setForm((f) => ({ ...f, amountPaid: e.target.value }))}
              inputProps={{ min: 0, step: 0.01 }}
            />
            <TextField
              label="Balance Amount"
              size="small"
              value={computedBalance.toFixed(2)}
              InputProps={{ readOnly: true }}
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Payment Method</InputLabel>
              <Select
                value={form.paymentMethod}
                label="Payment Method"
                onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
              >
                {['Cash', 'Bank Transfer', 'Cheque', 'Card', 'UPI'].map((m) => (
                  <MenuItem key={m} value={m}>{m}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Payment Date"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={form.paymentDate}
              onChange={(e) => setForm((f) => ({ ...f, paymentDate: e.target.value }))}
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={form.status}
                label="Status"
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                {['Pending', 'Partial', 'Paid', 'Refunded'].map((s) => (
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
            disabled={!form.invoiceNumber || !form.amountPaid || saveMutation.isPending}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          Delete payment <strong>{deleteTarget?.paymentId}</strong>? This cannot be undone.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => deleteMutation.mutate(deleteTarget.id)}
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
