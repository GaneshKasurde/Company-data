import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  CircularProgress,
  Alert,
} from '@mui/material'
import {
  Add,
  Edit,
  Delete,
} from '@mui/icons-material'
import { api } from '../api/client'

const roleColors = {
  Admin: 'error',
  Executive: 'info',
  Verification: 'success',
  Accounts: 'warning',
  Compliance: 'secondary',
  MCA: 'primary',
}

const roles = ['Admin', 'Executive', 'Verification', 'Accounts', 'Compliance', 'MCA']
const departments = ['Management', 'Sales', 'Compliance', 'Accounts', 'MCA', 'Verification']
const statuses = ['Active', 'Inactive']

const initialForm = {
  userName: '',
  email: '',
  role: '',
  department: '',
  status: 'Active',
}

export default function UserManagement() {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [deletingUser, setDeletingUser] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})

  const { data: users = [], isLoading, isError, error } = useQuery({
    queryKey: ['users'],
    queryFn: () => api('/users'),
  })

  const saveMutation = useMutation({
    mutationFn: (userData) => {
      if (editingUser) {
        return api(`/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify(userData),
        })
      }
      return api('/users', {
        method: 'POST',
        body: JSON.stringify(userData),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      enqueueSnackbar(editingUser ? 'User updated successfully' : 'User created successfully', { variant: 'success' })
      handleCloseDialog()
    },
    onError: (err) => {
      enqueueSnackbar(err.message || 'Failed to save user', { variant: 'error' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/users/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      enqueueSnackbar('User deleted successfully', { variant: 'success' })
      setDeleteDialogOpen(false)
      setDeletingUser(null)
    },
    onError: (err) => {
      enqueueSnackbar(err.message || 'Failed to delete user', { variant: 'error' })
    },
  })

  const handleOpenAdd = () => {
    setEditingUser(null)
    setForm(initialForm)
    setErrors({})
    setDialogOpen(true)
  }

  const handleOpenEdit = (user) => {
    setEditingUser(user)
    setForm({
      userName: user.userName || user.username || '',
      email: user.email || '',
      role: user.role || '',
      department: user.department || '',
      status: user.status || 'Active',
    })
    setErrors({})
    setDialogOpen(true)
  }

  const handleCloseDialog = () => {
    setDialogOpen(false)
    setEditingUser(null)
    setForm(initialForm)
    setErrors({})
  }

  const handleDeleteClick = (user) => {
    setDeletingUser(user)
    setDeleteDialogOpen(true)
  }

  const handleConfirmDelete = () => {
    if (deletingUser) deleteMutation.mutate(deletingUser.id)
  }

  const validate = () => {
    const errs = {}
    if (!form.userName.trim()) errs.userName = 'User name is required'
    if (!form.email.trim()) errs.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Invalid email format'
    if (!form.role) errs.role = 'Role is required'
    if (!form.department) errs.department = 'Department is required'
    if (!form.status) errs.status = 'Status is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = () => {
    if (!validate()) return
    saveMutation.mutate(form)
  }

  const handleFormChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const userList = Array.isArray(users) ? users : users?.data || users?.users || []

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          User Management
        </Typography>
        <Button variant="contained" startIcon={<Add />} onClick={handleOpenAdd}>
          Add User
        </Button>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : isError ? (
        <Alert severity="error">{error?.message || 'Failed to load users'}</Alert>
      ) : userList.length === 0 ? (
        <Alert severity="info">No users found. Click "Add User" to create one.</Alert>
      ) : (
        <TableContainer component={Paper} sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>User Name</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>Role</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>Department</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: '#f9fafb' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {userList.map((user, i) => (
                <TableRow key={user.id || i} hover>
                  <TableCell>{user.userName || user.username || '-'}</TableCell>
                  <TableCell>{user.email || '-'}</TableCell>
                  <TableCell>
                    <Chip
                      label={user.role || 'N/A'}
                      size="small"
                      color={roleColors[user.role] || 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{user.department || '-'}</TableCell>
                  <TableCell>
                    <Chip
                      label={user.status || 'N/A'}
                      size="small"
                      color={user.status === 'Active' ? 'success' : user.status === 'Inactive' ? 'default' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton size="small" onClick={() => handleOpenEdit(user)} title="Edit">
                      <Edit fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDeleteClick(user)} title="Delete" color="error">
                      <Delete fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editingUser ? 'Edit User' : 'Add User'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="User Name"
              size="small"
              value={form.userName}
              onChange={handleFormChange('userName')}
              error={!!errors.userName}
              helperText={errors.userName}
              required
              fullWidth
            />
            <TextField
              label="Email"
              type="email"
              size="small"
              value={form.email}
              onChange={handleFormChange('email')}
              error={!!errors.email}
              helperText={errors.email}
              required
              fullWidth
            />
            <FormControl fullWidth size="small" required error={!!errors.role}>
              <InputLabel>Role</InputLabel>
              <Select value={form.role} label="Role" onChange={handleFormChange('role')}>
                {roles.map((r) => (
                  <MenuItem key={r} value={r}>{r}</MenuItem>
                ))}
              </Select>
              {errors.role && <Typography variant="caption" color="error">{errors.role}</Typography>}
            </FormControl>
            <FormControl fullWidth size="small" required error={!!errors.department}>
              <InputLabel>Department</InputLabel>
              <Select value={form.department} label="Department" onChange={handleFormChange('department')}>
                {departments.map((d) => (
                  <MenuItem key={d} value={d}>{d}</MenuItem>
                ))}
              </Select>
              {errors.department && <Typography variant="caption" color="error">{errors.department}</Typography>}
            </FormControl>
            <FormControl fullWidth size="small" required error={!!errors.status}>
              <InputLabel>Status</InputLabel>
              <Select value={form.status} label="Status" onChange={handleFormChange('status')}>
                {statuses.map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </Select>
              {errors.status && <Typography variant="caption" color="error">{errors.status}</Typography>}
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saveMutation.isPending}
            startIcon={saveMutation.isPending ? <CircularProgress size={18} /> : null}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete user <strong>{deletingUser?.userName || deletingUser?.username || ''}</strong>?
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDelete}
            disabled={deleteMutation.isPending}
            startIcon={deleteMutation.isPending ? <CircularProgress size={18} /> : null}
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
