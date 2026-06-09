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

const SHAREHOLDER_TYPES = ['Individual', 'Company', 'Trust', 'Others'];

const emptyForm = {
  name: '', shareholderType: '', pan: '', aadhaar: '',
  mobile: '', email: '', numberOfShares: '', sharePercentage: '', investmentAmount: '',
};

export default function Shareholders() {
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

  const shareholdersQuery = useQuery({
    queryKey: ['shareholders', selectedCompany],
    queryFn: () => api(`/companies/${encodedCompany}/shareholders`),
    enabled: !!selectedCompany,
  });

  const createMutation = useMutation({
    mutationFn: (data) => api(`/companies/${encodedCompany}/shareholders`, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shareholders', selectedCompany] });
      setToast({ open: true, message: 'Shareholder added', severity: 'success' });
      closeDialog();
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const updateMutation = useMutation({
    mutationFn: (data) => api(`/companies/${encodedCompany}/shareholders/${editId}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shareholders', selectedCompany] });
      setToast({ open: true, message: 'Shareholder updated', severity: 'success' });
      closeDialog();
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api(`/companies/${encodedCompany}/shareholders/${deleteId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shareholders', selectedCompany] });
      setToast({ open: true, message: 'Shareholder deleted', severity: 'success' });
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

  const openEditDialog = (shareholder) => {
    setForm(shareholder);
    setEditId(shareholder._id || shareholder.id);
    setErrors({});
    setDialogOpen(true);
  };

  const validate = (data) => {
    const errs = {};
    if (!data.name) errs.name = 'Required';
    if (!data.shareholderType) errs.shareholderType = 'Required';
    if (!data.mobile) errs.mobile = 'Required';
    if (!data.email) errs.email = 'Required';
    if (!data.numberOfShares) errs.numberOfShares = 'Required';
    if (!data.sharePercentage) errs.sharePercentage = 'Required';
    if (!data.investmentAmount) errs.investmentAmount = 'Required';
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
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>Shareholders</Typography>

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
            <Button variant="contained" startIcon={<Add />} onClick={openAddDialog}>Add Shareholder</Button>
          </Box>
          <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>PAN</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Mobile</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Shares</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>%</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Amount</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shareholdersQuery.isLoading ? (
                    <TableRow><TableCell colSpan={9} align="center" sx={{ py: 4 }}><CircularProgress /></TableCell></TableRow>
                  ) : shareholdersQuery.isError ? (
                    <TableRow><TableCell colSpan={9} align="center"><Alert severity="error">{shareholdersQuery.error.message}</Alert></TableCell></TableRow>
                  ) : shareholdersQuery.data?.length === 0 ? (
                    <TableRow><TableCell colSpan={9} align="center" sx={{ color: '#9ca3af', py: 4 }}>No shareholders found</TableCell></TableRow>
                  ) : (
                    shareholdersQuery.data?.map((s) => (
                      <TableRow key={s._id || s.id} hover>
                        <TableCell>{s.name}</TableCell>
                        <TableCell>{s.shareholderType}</TableCell>
                        <TableCell>{s.pan || '-'}</TableCell>
                        <TableCell>{s.mobile}</TableCell>
                        <TableCell>{s.email}</TableCell>
                        <TableCell>{s.numberOfShares}</TableCell>
                        <TableCell>{s.sharePercentage}</TableCell>
                        <TableCell>{s.investmentAmount}</TableCell>
                        <TableCell>
                          <IconButton size="small" onClick={() => openEditDialog(s)}><Edit /></IconButton>
                          <IconButton size="small" color="error" onClick={() => setDeleteId(s._id || s.id)}><Delete /></IconButton>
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
        <DialogTitle sx={{ fontWeight: 700 }}>{editId ? 'Edit Shareholder' : 'Add Shareholder'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
            <TextField label="Name" name="name" value={form.name || ''} onChange={handleChange} error={!!errors.name} helperText={errors.name} />
            <TextField select label="Shareholder Type" name="shareholderType" value={form.shareholderType || ''} onChange={handleChange} error={!!errors.shareholderType} helperText={errors.shareholderType}>
              {SHAREHOLDER_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </TextField>
            <TextField label="PAN" name="pan" value={form.pan || ''} onChange={handleChange} />
            <TextField label="Aadhaar" name="aadhaar" value={form.aadhaar || ''} onChange={handleChange} />
            <TextField label="Mobile" name="mobile" value={form.mobile || ''} onChange={handleChange} error={!!errors.mobile} helperText={errors.mobile} />
            <TextField label="Email" name="email" value={form.email || ''} onChange={handleChange} error={!!errors.email} helperText={errors.email} />
            <TextField label="Number of Shares" name="numberOfShares" type="number" value={form.numberOfShares || ''} onChange={handleChange} error={!!errors.numberOfShares} helperText={errors.numberOfShares} />
            <TextField label="Share Percentage" name="sharePercentage" type="number" value={form.sharePercentage || ''} onChange={handleChange} error={!!errors.sharePercentage} helperText={errors.sharePercentage} />
            <TextField label="Investment Amount" name="investmentAmount" type="number" value={form.investmentAmount || ''} onChange={handleChange} error={!!errors.investmentAmount} helperText={errors.investmentAmount} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
            {(createMutation.isPending || updateMutation.isPending) ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteId} title="Delete Shareholder" message="Are you sure you want to delete this shareholder?" onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteId(null)} />

      <Snackbar open={toast.open} autoHideDuration={3000} onClose={() => setToast({ ...toast, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={toast.severity} variant="filled">{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
