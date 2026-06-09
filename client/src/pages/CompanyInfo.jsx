import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import {
  Box, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Paper, Typography, IconButton, CircularProgress,
  Alert, Snackbar, Chip, Tooltip,
} from '@mui/material';
import { Edit, Delete, Add, Forward, History } from '@mui/icons-material';
import ConfirmDialog from '../components/ConfirmDialog';

const COMPANY_TYPES = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'Public Limited'];

const emptyForm = {
  companyType: '', proposedName1: '', proposedName2: '', proposedName3: '',
  businessActivity: '', authorizedCapital: '', paidupCapital: '',
  registeredAddress: '', city: '', state: '', country: '', pincode: '',
  companyEmail: '', companyMobile: '',
};

export default function CompanyInfo() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [forwardId, setForwardId] = useState(null);
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const companiesQuery = useQuery({
    queryKey: ['companies'],
    queryFn: () => api('/companies'),
  });

  const createMutation = useMutation({
    mutationFn: (data) => api('/companies', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      setToast({ open: true, message: 'Company created', severity: 'success' });
      setDialogOpen(false);
      setForm(emptyForm);
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api(`/companies/${encodeURIComponent(deleteId)}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      setToast({ open: true, message: 'Company deleted', severity: 'success' });
      setDeleteId(null);
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const forwardMutation = useMutation({
    mutationFn: (name) => api(`/companies/${encodeURIComponent(name)}/forward`, { method: 'POST' }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setToast({ open: true, message: data.message || 'Forwarded to client', severity: 'success' });
      setForwardId(null);
      if (data.clientId) {
        setTimeout(() => navigate(`/clients/${data.clientId}`), 600);
      }
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  });

  const validate = (data) => {
    const errs = {};
    if (!data.companyType) errs.companyType = 'Required';
    if (!data.proposedName1) errs.proposedName1 = 'Required';
    if (!data.businessActivity) errs.businessActivity = 'Required';
    if (!data.authorizedCapital) errs.authorizedCapital = 'Required';
    if (!data.paidupCapital) errs.paidupCapital = 'Required';
    if (!data.companyEmail) errs.companyEmail = 'Required';
    if (!data.companyMobile) errs.companyMobile = 'Required';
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
    createMutation.mutate({ ...form, name: form.proposedName1 });
  };

  const openAddDialog = () => {
    setForm(emptyForm);
    setErrors({});
    setDialogOpen(true);
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Companies</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={openAddDialog}>Add Company</Button>
      </Box>
      <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Company Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {companiesQuery.isLoading ? (
                <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4 }}><CircularProgress /></TableCell></TableRow>
              ) : companiesQuery.isError ? (
                <TableRow><TableCell colSpan={5} align="center"><Alert severity="error">{companiesQuery.error.message}</Alert></TableCell></TableRow>
              ) : companiesQuery.data?.length === 0 ? (
                <TableRow><TableCell colSpan={5} align="center" sx={{ color: '#9ca3af', py: 4 }}>No companies found</TableCell></TableRow>
              ) : (
                companiesQuery.data?.map((company) => {
                  const companyName = company.name || company.companyName || company.proposedName1;
                  const isReverted = !!company.revertedFromClientAt;
                  return (
                    <TableRow key={companyName} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/companies/${encodeURIComponent(companyName)}`)}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {companyName}
                          {isReverted && (
                            <Tooltip title={`Reverted on ${new Date(company.revertedFromClientAt).toLocaleDateString()}`}>
                              <Chip
                                label="Reverted"
                                size="small"
                                icon={<History sx={{ fontSize: 14 }} />}
                                sx={{ height: 22, fontSize: 11, bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 600 }}
                              />
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>{company.companyType}</TableCell>
                      <TableCell>{company.status || 'Active'}</TableCell>
                      <TableCell>{company.createdAt ? new Date(company.createdAt).toLocaleDateString() : '-'}</TableCell>
                      <TableCell>
                        {isReverted && (
                          <Tooltip title="Convert this company back to a client">
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              startIcon={<Forward sx={{ fontSize: 16 }} />}
                              onClick={(e) => { e.stopPropagation(); setForwardId(companyName); }}
                              sx={{ textTransform: 'none', mr: 1 }}
                            >
                              Forward to Client
                            </Button>
                          </Tooltip>
                        )}
                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); navigate(`/companies/${encodeURIComponent(companyName)}`); }}><Edit /></IconButton>
                        <IconButton size="small" color="error" onClick={(e) => { e.stopPropagation(); setDeleteId(companyName); }}><Delete /></IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Add Company</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
            <TextField select label="Company Type" name="companyType" value={form.companyType} onChange={handleChange} error={!!errors.companyType} helperText={errors.companyType}>
              {COMPANY_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </TextField>
            <TextField label="Proposed Name 1" name="proposedName1" value={form.proposedName1} onChange={handleChange} error={!!errors.proposedName1} helperText={errors.proposedName1} />
            <TextField label="Proposed Name 2" name="proposedName2" value={form.proposedName2} onChange={handleChange} />
            <TextField label="Proposed Name 3" name="proposedName3" value={form.proposedName3} onChange={handleChange} />
            <TextField label="Business Activity" name="businessActivity" value={form.businessActivity} onChange={handleChange} multiline rows={3} sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }} error={!!errors.businessActivity} helperText={errors.businessActivity} />
            <TextField label="Authorized Capital" name="authorizedCapital" type="number" value={form.authorizedCapital} onChange={handleChange} error={!!errors.authorizedCapital} helperText={errors.authorizedCapital} />
            <TextField label="Paid-up Capital" name="paidupCapital" type="number" value={form.paidupCapital} onChange={handleChange} error={!!errors.paidupCapital} helperText={errors.paidupCapital} />
            <TextField label="Registered Address" name="registeredAddress" value={form.registeredAddress} onChange={handleChange} multiline rows={2} sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }} />
            <TextField label="City" name="city" value={form.city} onChange={handleChange} />
            <TextField label="State" name="state" value={form.state} onChange={handleChange} />
            <TextField label="Country" name="country" value={form.country} onChange={handleChange} />
            <TextField label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} />
            <TextField label="Company Email" name="companyEmail" value={form.companyEmail} onChange={handleChange} error={!!errors.companyEmail} helperText={errors.companyEmail} />
            <TextField label="Company Mobile" name="companyMobile" value={form.companyMobile} onChange={handleChange} error={!!errors.companyMobile} helperText={errors.companyMobile} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!forwardId}
        title="Forward to Client?"
        message={`This will convert "${forwardId}" back to a client. The company record will be marked as 'converted_to_client' and a new client record will be created with all directors, shareholders, and KYC data.`}
        confirmLabel="Forward"
        confirmColor="success"
        loading={forwardMutation.isPending}
        onConfirm={() => forwardMutation.mutate(forwardId)}
        onCancel={() => setForwardId(null)}
      />

      <ConfirmDialog open={!!deleteId} title="Delete Company" message="Are you sure?" onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteId(null)} />

      <Snackbar open={toast.open} autoHideDuration={3000} onClose={() => setToast({ ...toast, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={toast.severity} variant="filled">{toast.message}</Alert>
      </Snackbar>
    </Box>
  );
}
