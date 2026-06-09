import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import {
  Box, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, Typography, IconButton, CircularProgress,
  Alert, Snackbar, FormControl, InputLabel, Select,
} from '@mui/material';
import { Edit, Delete, Add } from '@mui/icons-material';
import ConfirmDialog from '../components/ConfirmDialog';

const GENDER_OPTIONS = ['Male', 'Female', 'Other'];

const emptyForm = {
  directorName: '', fatherName: '', dob: '', gender: '', nationality: '',
  occupation: '', mobile: '', email: '', pan: '', aadhaar: '', din: '',
  passportNumber: '', residentialAddress: '',
};

export default function Directors() {
  const queryClient = useQueryClient();
  const [selectedCompany, setSelectedCompany] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const companiesQuery = useQuery({
    queryKey: ['companies'],
    queryFn: () => api('/companies'),
  });

  const encodedCompany = encodeURIComponent(selectedCompany);

  const directorsQuery = useQuery({
    queryKey: ['directors', selectedCompany],
    queryFn: () => api(`/companies/${encodedCompany}/directors`),
    enabled: !!selectedCompany,
  });

  const createMutation = useMutation({
    mutationFn: (data) => api(`/companies/${encodedCompany}/directors`, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['directors', selectedCompany] });
      setToast({ open: true, message: 'Director added', severity: 'success' });
      closeDialog();
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const updateMutation = useMutation({
    mutationFn: (data) => api(`/companies/${encodedCompany}/directors/${editId}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['directors', selectedCompany] });
      setToast({ open: true, message: 'Director updated', severity: 'success' });
      closeDialog();
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api(`/companies/${encodedCompany}/directors/${deleteId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['directors', selectedCompany] });
      setToast({ open: true, message: 'Director deleted', severity: 'success' });
      setDeleteId(null);
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const closeDialog = () => {
    setDialogOpen(false);
    setForm(emptyForm);
    setEditId(null);
    setErrors({});
  };

  const openAddDialog = () => {
    setForm(emptyForm);
    setEditId(null);
    setErrors({});
    setDialogOpen(true);
  };

  const openEditDialog = (director) => {
    setForm(director);
    setEditId(director._id || director.id);
    setErrors({});
    setDialogOpen(true);
  };

  const validate = (data) => {
    const errs = {};
    if (!data.directorName) errs.directorName = 'Required';
    if (!data.fatherName) errs.fatherName = 'Required';
    if (!data.dob) errs.dob = 'Required';
    if (!data.gender) errs.gender = 'Required';
    if (!data.mobile) errs.mobile = 'Required';
    if (!data.email) errs.email = 'Required';
    if (!data.pan) errs.pan = 'Required';
    return errs;
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: '' });
  };

  const handleSave = () => {
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (editId) {
      updateMutation.mutate(form);
    } else {
      createMutation.mutate(form);
    }
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>Directors</Typography>

      <FormControl sx={{ minWidth: 300, mb: 3 }}>
        <InputLabel>Select Company</InputLabel>
        <Select
          value={selectedCompany}
          label="Select Company"
          onChange={(e) => { setSelectedCompany(e.target.value); setDeleteId(null); }}
        >
          {companiesQuery.isLoading ? (
            <MenuItem disabled>Loading...</MenuItem>
          ) : companiesQuery.isError ? (
            <MenuItem disabled>Error loading companies</MenuItem>
          ) : (
            companiesQuery.data?.map((c) => {
              const cname = c.name || c.companyName || c.proposedName1;
              return (
                <MenuItem key={cname} value={cname}>
                  {cname}
                </MenuItem>
              );
            })
          )}
        </Select>
      </FormControl>

      {selectedCompany && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button variant="contained" startIcon={<Add />} onClick={openAddDialog}>Add Director</Button>
          </Box>
          <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Father Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>DOB</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Gender</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>DIN</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>PAN</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Mobile</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {directorsQuery.isLoading ? (
                    <TableRow><TableCell colSpan={9} align="center" sx={{ py: 4 }}><CircularProgress /></TableCell></TableRow>
                  ) : directorsQuery.isError ? (
                    <TableRow><TableCell colSpan={9} align="center"><Alert severity="error">{directorsQuery.error.message}</Alert></TableCell></TableRow>
                  ) : directorsQuery.data?.length === 0 ? (
                    <TableRow><TableCell colSpan={9} align="center" sx={{ color: '#9ca3af', py: 4 }}>No directors found</TableCell></TableRow>
                  ) : (
                    directorsQuery.data?.map((d) => (
                      <TableRow key={d._id || d.id} hover>
                        <TableCell>{d.directorName}</TableCell>
                        <TableCell>{d.fatherName}</TableCell>
                        <TableCell>{d.dob ? new Date(d.dob).toLocaleDateString() : '-'}</TableCell>
                        <TableCell>{d.gender}</TableCell>
                        <TableCell>{d.din || '-'}</TableCell>
                        <TableCell>{d.pan}</TableCell>
                        <TableCell>{d.mobile}</TableCell>
                        <TableCell>{d.email}</TableCell>
                        <TableCell>
                          <IconButton size="small" onClick={() => openEditDialog(d)}><Edit /></IconButton>
                          <IconButton size="small" color="error" onClick={() => setDeleteId(d._id || d.id)}><Delete /></IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}

      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editId ? 'Edit Director' : 'Add Director'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
            <TextField label="Director Name" name="directorName" value={form.directorName || ''} onChange={handleChange} error={!!errors.directorName} helperText={errors.directorName} />
            <TextField label="Father Name" name="fatherName" value={form.fatherName || ''} onChange={handleChange} error={!!errors.fatherName} helperText={errors.fatherName} />
            <TextField label="Date of Birth" name="dob" type="date" value={form.dob ? form.dob.substring(0, 10) : ''} onChange={handleChange} InputLabelProps={{ shrink: true }} error={!!errors.dob} helperText={errors.dob} />
            <TextField select label="Gender" name="gender" value={form.gender || ''} onChange={handleChange} error={!!errors.gender} helperText={errors.gender}>
              {GENDER_OPTIONS.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
            </TextField>
            <TextField label="Nationality" name="nationality" value={form.nationality || ''} onChange={handleChange} />
            <TextField label="Occupation" name="occupation" value={form.occupation || ''} onChange={handleChange} />
            <TextField label="Mobile" name="mobile" value={form.mobile || ''} onChange={handleChange} error={!!errors.mobile} helperText={errors.mobile} />
            <TextField label="Email" name="email" value={form.email || ''} onChange={handleChange} error={!!errors.email} helperText={errors.email} />
            <TextField label="PAN" name="pan" value={form.pan || ''} onChange={handleChange} error={!!errors.pan} helperText={errors.pan} />
            <TextField label="Aadhaar" name="aadhaar" value={form.aadhaar || ''} onChange={handleChange} />
            <TextField label="DIN" name="din" value={form.din || ''} onChange={handleChange} />
            <TextField label="Passport Number" name="passportNumber" value={form.passportNumber || ''} onChange={handleChange} />
            <TextField label="Residential Address" name="residentialAddress" value={form.residentialAddress || ''} onChange={handleChange} multiline rows={2} sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
            {(createMutation.isPending || updateMutation.isPending) ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteId} title="Delete Director" message="Are you sure you want to delete this director?" onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteId(null)} />

      <Snackbar open={toast.open} autoHideDuration={3000} onClose={() => setToast({ ...toast, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={toast.severity} variant="filled">{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
