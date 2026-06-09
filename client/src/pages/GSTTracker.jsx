import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, DialogContentText, TextField, MenuItem,
  CircularProgress, Chip,
} from '@mui/material'
import { Edit, Delete } from '@mui/icons-material'
import DataTable from '../components/DataTable'
import { api } from '../api/client'

const statusOptions = ['Pending', 'Submitted', 'Approved', 'Rejected']

const statusColors = {
  Pending: 'warning', Submitted: 'info', Approved: 'success', Rejected: 'error',
}

const emptyForm = {
  companyName: '', gstNumber: '',
  applicationDate: '', status: 'Pending', remarks: '',
}

export default function GSTTracker() {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [dialog, setDialog] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['gst-tracker'],
    queryFn: () => api('/gst-tracker'),
  })

  const upsertMutation = useMutation({
    mutationFn: (data) => {
      if (data.id) return api(`/gst-tracker/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
      return api('/gst-tracker', { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      enqueueSnackbar(editItem ? 'GST record updated' : 'GST record created', { variant: 'success' })
      setDialog(false)
      setEditItem(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['gst-tracker'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/gst-tracker/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      enqueueSnackbar('GST record deleted', { variant: 'success' })
      setDeleteDialog(false)
      setDeleteId(null)
      queryClient.invalidateQueries({ queryKey: ['gst-tracker'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const handleEdit = (row) => {
    setEditItem(row)
    setForm({
      companyName: row.companyName || '',
      gstNumber: row.gstNumber || '',
      applicationDate: row.applicationDate ? row.applicationDate.split('T')[0] : '',
      status: row.status || 'Pending',
      remarks: row.remarks || '',
    })
    setDialog(true)
  }

  const handleDelete = (row) => {
    setDeleteId(row.id)
    setDeleteDialog(true)
  }

  const handleSave = () => {
    const payload = editItem ? { ...form, id: editItem.id } : form
    upsertMutation.mutate(payload)
  }

  const columns = [
    { key: 'companyName', label: 'Company Name' },
    { key: 'gstNumber', label: 'GST Number' },
    { key: 'applicationDate', label: 'Application Date', render: (val) => val ? val.split('T')[0] : '-' },
    {
      key: 'status',
      label: 'Status',
      render: (val) => val ? <Chip label={val} size="small" color={statusColors[val] || 'default'} /> : '-',
    },
    { key: 'remarks', label: 'Remarks' },
  ]

  const actions = [
    { label: 'Edit', icon: <Edit />, onClick: handleEdit },
    { label: 'Delete', icon: <Delete />, color: 'error', onClick: handleDelete },
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>GST Tracker</Typography>
        <Button variant="contained" onClick={() => { setEditItem(null); setForm(emptyForm); setDialog(true) }}>
          Add GST Record
        </Button>
      </Box>
      <DataTable columns={columns} data={items} actions={actions} loading={isLoading} />

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editItem ? 'Edit GST Record' : 'Add GST Record'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Company Name" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} required />
            <TextField label="GST Number" value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
            <TextField label="Application Date" type="date" InputLabelProps={{ shrink: true }} value={form.applicationDate} onChange={(e) => setForm({ ...form, applicationDate: e.target.value })} />
            <TextField label="Status" select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {statusOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Remarks" multiline rows={3} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(false); setEditItem(null); setForm(emptyForm) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.companyName || upsertMutation.isPending}>
            {upsertMutation.isPending ? <CircularProgress size={20} /> : (editItem ? 'Update' : 'Create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <DialogContentText>Are you sure you want to delete this GST record? This action cannot be undone.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => deleteMutation.mutate(deleteId)} disabled={deleteMutation.isPending}>
            {deleteMutation.isPending ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
