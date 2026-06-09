import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, DialogContentText, TextField, MenuItem,
  CircularProgress, Chip,
} from '@mui/material'
import { Edit, Delete, SwapHoriz } from '@mui/icons-material'
import DataTable from '../components/DataTable'
import { api } from '../api/client'

const sourceOptions = ['Website', 'Referral', 'Social Media', 'Cold Call', 'Walk-in', 'Other']
const serviceOptions = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'GST Registration', 'Trademark', 'FSSAI', 'MSME', 'IEC']
const statusOptions = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost']

const statusColors = {
  New: 'info', Contacted: 'warning', Qualified: 'primary', Converted: 'success', Lost: 'error',
}

const emptyForm = {
  leadName: '', mobile: '', email: '', source: '', serviceInterested: '',
  assignedExecutive: '', status: 'New',
}

export default function Leads() {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [dialog, setDialog] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ['leads'],
    queryFn: () => api('/leads'),
  })

  const upsertMutation = useMutation({
    mutationFn: (data) => {
      if (data.id) return api(`/leads/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
      return api('/leads', { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      enqueueSnackbar(editItem ? 'Lead updated' : 'Lead created', { variant: 'success' })
      setDialog(false)
      setEditItem(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/leads/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      enqueueSnackbar('Lead deleted', { variant: 'success' })
      setDeleteDialog(false)
      setDeleteId(null)
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const convertMutation = useMutation({
    mutationFn: (id) => api(`/leads/${id}/convert`, { method: 'POST' }),
    onSuccess: () => {
      enqueueSnackbar('Lead converted to client', { variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const handleEdit = (row) => {
    setEditItem(row)
    setForm({
      leadName: row.leadName || '',
      mobile: row.mobile || '',
      email: row.email || '',
      source: row.source || '',
      serviceInterested: row.serviceInterested || '',
      assignedExecutive: row.assignedExecutive || '',
      status: row.status || 'New',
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
    { key: 'leadName', label: 'Lead Name' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'email', label: 'Email' },
    { key: 'source', label: 'Source' },
    { key: 'serviceInterested', label: 'Service Interested' },
    { key: 'assignedExecutive', label: 'Assigned Executive' },
    {
      key: 'status',
      label: 'Status',
      render: (val) => val ? <Chip label={val} size="small" color={statusColors[val] || 'default'} /> : '-',
    },
  ]

  const actions = [
    { label: 'Edit', icon: <Edit />, onClick: handleEdit },
    { label: 'Delete', icon: <Delete />, color: 'error', onClick: handleDelete },
    {
      label: 'Convert to Client',
      icon: <SwapHoriz />,
      color: 'success',
      onClick: (row) => convertMutation.mutate(row.id),
    },
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Lead Management</Typography>
        <Button variant="contained" onClick={() => { setEditItem(null); setForm(emptyForm); setDialog(true) }}>
          Add Lead
        </Button>
      </Box>
      <DataTable columns={columns} data={leads} actions={actions} loading={isLoading} />

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editItem ? 'Edit Lead' : 'Add Lead'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Lead Name" value={form.leadName} onChange={(e) => setForm({ ...form, leadName: e.target.value })} required />
            <TextField label="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <TextField label="Source" select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              {sourceOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Service Interested" select value={form.serviceInterested} onChange={(e) => setForm({ ...form, serviceInterested: e.target.value })}>
              {serviceOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Assigned Executive" value={form.assignedExecutive} onChange={(e) => setForm({ ...form, assignedExecutive: e.target.value })} />
            <TextField label="Status" select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {statusOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(false); setEditItem(null); setForm(emptyForm) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.leadName || upsertMutation.isPending}>
            {upsertMutation.isPending ? <CircularProgress size={20} /> : (editItem ? 'Update' : 'Create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <DialogContentText>Are you sure you want to delete this lead? This action cannot be undone.</DialogContentText>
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
