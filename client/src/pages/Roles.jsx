import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, DialogContentText, TextField,
  CircularProgress,
} from '@mui/material'
import { Edit, Delete } from '@mui/icons-material'
import DataTable from '../components/DataTable'
import { api } from '../api/client'

const emptyForm = {
  name: '', 
  sonOf: '', 
  address: '', 
  occupation: '',
}

export default function Roles() {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [dialog, setDialog] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: () => api('/roles'),
  })

  const upsertMutation = useMutation({
    mutationFn: (data) => {
      if (data.id) return api(`/roles/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
      return api('/roles', { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      enqueueSnackbar(editItem ? 'Role updated' : 'Role created', { variant: 'success' })
      setDialog(false)
      setEditItem(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['roles'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/roles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      enqueueSnackbar('Role deleted', { variant: 'success' })
      setDeleteDialog(false)
      setDeleteId(null)
      queryClient.invalidateQueries({ queryKey: ['roles'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const handleEdit = (row) => {
    setEditItem(row)
    setForm({
      name: row.name || '',
      sonOf: row.sonOf || '',
      address: row.address || '',
      occupation: row.occupation || '',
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
    { key: 'name', label: 'Name' },
    { key: 'sonOf', label: 'S/O Name' },
    { key: 'address', label: 'Address' },
    { key: 'occupation', label: 'Occupation' },
  ]

  const actions = [
    { label: 'Edit', icon: <Edit />, onClick: handleEdit },
    { label: 'Delete', icon: <Delete />, color: 'error', onClick: handleDelete },
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Roles Management</Typography>
        <Button variant="contained" onClick={() => { setEditItem(null); setForm(emptyForm); setDialog(true) }}>
          Add Role
        </Button>
      </Box>
      <DataTable columns={columns} data={items} actions={actions} loading={isLoading} />

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editItem ? 'Edit Role' : 'Add Role'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField 
              label="Name" 
              value={form.name} 
              onChange={(e) => setForm({ ...form, name: e.target.value })} 
              required 
              fullWidth
            />
            <TextField 
              label="S/O Name (Son/Daughter Of)" 
              value={form.sonOf} 
              onChange={(e) => setForm({ ...form, sonOf: e.target.value })} 
              fullWidth
            />
            <TextField 
              label="Address" 
              value={form.address} 
              onChange={(e) => setForm({ ...form, address: e.target.value })} 
              multiline 
              rows={3} 
              fullWidth
            />
            <TextField 
              label="Occupation" 
              value={form.occupation} 
              onChange={(e) => setForm({ ...form, occupation: e.target.value })} 
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(false); setEditItem(null); setForm(emptyForm) }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.name || upsertMutation.isPending}>
            {upsertMutation.isPending ? <CircularProgress size={20} /> : (editItem ? 'Update' : 'Create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <DialogContentText>Are you sure you want to delete this role? This action cannot be undone.</DialogContentText>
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
