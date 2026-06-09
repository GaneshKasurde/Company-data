import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Typography, Chip, Snackbar, Alert, CircularProgress,
} from '@mui/material'
import { Add, Edit, Delete } from '@mui/icons-material'
import { api } from '../api/client'
import DataTable from '../components/DataTable'

const serviceTypes = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'GST Registration', 'Trademark', 'FSSAI', 'MSME', 'IEC']
const packages = ['Basic', 'Standard', 'Premium']
const priorities = ['Low', 'Medium', 'High', 'Urgent']
const assignedTeams = ['Compliance', 'MCA', 'Accounts', 'Verification']
const statuses = ['New', 'In Progress', 'Documentation', 'Verification', 'Completed', 'Cancelled']

const statusColors = {
  New: 'default',
  'In Progress': 'info',
  Documentation: 'warning',
  Verification: 'primary',
  Completed: 'success',
  Cancelled: 'error',
}

const emptyForm = {
  serviceRequestNumber: '',
  serviceType: '',
  package: '',
  priority: '',
  assignedTeam: '',
  status: 'New',
  clientId: '',
}

export default function ServiceRequests() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' })
  const [deleteTarget, setDeleteTarget] = useState(null)

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['service-requests'],
    queryFn: () => api('/service-requests'),
  })

  const { data: clients = [] } = useQuery({
    queryKey: ['clients'],
    queryFn: () => api('/clients'),
  })

  const createMutation = useMutation({
    mutationFn: (data) =>
      api('/service-requests', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-requests'] })
      setToast({ open: true, message: 'Service request created', severity: 'success' })
      handleClose()
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const updateMutation = useMutation({
    mutationFn: (data) =>
      api(`/service-requests/${data.id || data._id}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-requests'] })
      setToast({ open: true, message: 'Service request updated', severity: 'success' })
      handleClose()
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/service-requests/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-requests'] })
      setToast({ open: true, message: 'Service request deleted', severity: 'success' })
      setDeleteTarget(null)
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const handleOpen = (row) => {
    if (row) {
      setEditing(row)
      setForm({
        serviceRequestNumber: row.serviceRequestNumber || '',
        serviceType: row.serviceType || '',
        package: row.package || '',
        priority: row.priority || '',
        assignedTeam: row.assignedTeam || '',
        status: row.status || 'New',
        clientId: row.clientId?._id || row.clientId?.id || row.clientId || '',
      })
    } else {
      setEditing(null)
      setForm(emptyForm)
    }
    setDialogOpen(true)
  }

  const handleClose = () => {
    setDialogOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  const handleSubmit = () => {
    if (editing) {
      updateMutation.mutate({ ...form, id: editing.id || editing._id })
    } else {
      createMutation.mutate(form)
    }
  }

  const isMutating = createMutation.isPending || updateMutation.isPending

  const columns = [
    { key: 'serviceRequestNumber', label: 'Request #' },
    { key: 'serviceType', label: 'Service Type' },
    { key: 'package', label: 'Package' },
    {
      key: 'priority',
      label: 'Priority',
      render: (val) => (
        <Chip
          size="small"
          label={val}
          color={
            val === 'Urgent' ? 'error' : val === 'High' ? 'warning' : val === 'Medium' ? 'info' : 'default'
          }
        />
      ),
    },
    { key: 'assignedTeam', label: 'Assigned Team' },
    {
      key: 'status',
      label: 'Status',
      render: (val) => <Chip size="small" label={val} color={statusColors[val] || 'default'} />,
    },
    {
      key: 'createdAt',
      label: 'Created',
      render: (val) => (val ? new Date(val).toLocaleDateString() : ''),
    },
  ]

  const rowActions = [
    {
      label: 'Edit',
      icon: <Edit />,
      onClick: (row) => handleOpen(row),
    },
    {
      label: 'Delete',
      icon: <Delete />,
      color: 'error',
      onClick: (row) => setDeleteTarget(row),
    },
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Service Requests
        </Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => handleOpen(null)}>
          Add Service Request
        </Button>
      </Box>

      <DataTable columns={columns} data={requests} actions={rowActions} loading={isLoading} />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editing ? 'Edit Service Request' : 'Add Service Request'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Request Number"
              value={form.serviceRequestNumber}
              onChange={(e) => setForm({ ...form, serviceRequestNumber: e.target.value })}
              size="small"
            />
            <TextField
              select
              label="Service Type"
              value={form.serviceType}
              onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
              size="small"
              required
            >
              {serviceTypes.map((t) => (
                <MenuItem key={t} value={t}>
                  {t}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Package"
              value={form.package}
              onChange={(e) => setForm({ ...form, package: e.target.value })}
              size="small"
              required
            >
              {packages.map((p) => (
                <MenuItem key={p} value={p}>
                  {p}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              size="small"
              required
            >
              {priorities.map((p) => (
                <MenuItem key={p} value={p}>
                  {p}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Assigned Team"
              value={form.assignedTeam}
              onChange={(e) => setForm({ ...form, assignedTeam: e.target.value })}
              size="small"
              required
            >
              {assignedTeams.map((t) => (
                <MenuItem key={t} value={t}>
                  {t}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              size="small"
            >
              {statuses.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Client"
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              size="small"
              required
            >
              {clients.map((c) => (
                <MenuItem key={c._id || c.id} value={c._id || c.id}>
                  {c.name || c.companyName || c.clientName || `${c.firstName || ''} ${c.lastName || ''}`.trim() || c._id}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={isMutating}
          >
            {isMutating ? <CircularProgress size={20} /> : editing ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete service request{' '}
            {deleteTarget?.serviceRequestNumber || deleteTarget?.id}?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => deleteMutation.mutate(deleteTarget.id || deleteTarget._id)}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast({ ...toast, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast({ ...toast, open: false })}
          variant="filled"
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
