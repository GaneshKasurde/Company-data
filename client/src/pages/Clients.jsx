import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, DialogContentText, TextField, MenuItem,
  CircularProgress, Tabs, Tab, Chip, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Paper, Checkbox,
  Accordion, AccordionSummary, AccordionDetails,
} from '@mui/material'
import { Edit, Archive, ArrowBack, ExpandMore, Undo, CloudUpload } from '@mui/icons-material'
import DataTable from '../components/DataTable'
import { api } from '../api/client'

const clientTypeOptions = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'Individual']
const statusOptions = ['Active', 'Inactive', 'Archived']

const emptyForm = {
  clientName: '', mobile: '', email: '', clientType: '',
  assignedExecutive: '', status: 'Active',
}

export default function Clients() {
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [dialog, setDialog] = useState(false)
  const [archiveDialog, setArchiveDialog] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [archiveId, setArchiveId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => api('/clients'),
  })

  const upsertMutation = useMutation({
    mutationFn: (data) => {
      const clientId = data.id || data._id;
      if (clientId) return api(`/clients/${clientId}`, { method: 'PUT', body: JSON.stringify(data) })
      return api('/clients', { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      enqueueSnackbar(editItem ? 'Client updated' : 'Client created', { variant: 'success' })
      setDialog(false)
      setEditItem(null)
      setForm(emptyForm)
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const archiveMutation = useMutation({
    mutationFn: (id) => api(`/clients/${id}`, { method: 'PUT', body: JSON.stringify({ status: 'Archived' }) }),
    onSuccess: () => {
      enqueueSnackbar('Client archived', { variant: 'success' })
      setArchiveDialog(false)
      setArchiveId(null)
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const handleEdit = (row) => {
    setEditItem(row)
    setForm({
      clientName: row.clientName || '',
      mobile: row.mobile || '',
      email: row.email || '',
      clientType: row.clientType || '',
      assignedExecutive: row.assignedExecutive || '',
      status: row.status || 'Active',
    })
    setDialog(true)
  }

  const handleArchive = (row) => {
    setArchiveId(row.id || row._id)
    setArchiveDialog(true)
  }

  const columns = [
    { key: 'clientName', label: 'Client Name' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'email', label: 'Email' },
    { key: 'clientType', label: 'Client Type' },
    { key: 'assignedExecutive', label: 'Assigned Executive' },
    {
      key: 'createdDate',
      label: 'Created Date',
      render: (val) => val ? new Date(val).toLocaleDateString() : '-',
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const color = val === 'Active' ? 'success' : val === 'Inactive' ? 'warning' : 'default'
        return val ? <Chip label={val} size="small" color={color} /> : '-'
      },
    },
  ]

  const actions = [
    { label: 'Edit', icon: <Edit />, onClick: handleEdit },
    { label: 'Archive', icon: <Archive />, color: 'warning', onClick: handleArchive },
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Client Management</Typography>
        <Button variant="contained" onClick={() => { setEditItem(null); setForm(emptyForm); setDialog(true) }}>
          Add Client
        </Button>
      </Box>
      <DataTable
        columns={columns}
        data={clients}
        actions={actions}
        loading={isLoading}
        onRowClick={(row) => navigate(`/clients/${row.id || row._id}`)}
      />

      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editItem ? 'Edit Client' : 'Add Client'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Client Name" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} required />
            <TextField label="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <TextField label="Client Type" select value={form.clientType} onChange={(e) => setForm({ ...form, clientType: e.target.value })}>
              {clientTypeOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Assigned Executive" value={form.assignedExecutive} onChange={(e) => setForm({ ...form, assignedExecutive: e.target.value })} />
            <TextField label="Status" select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {statusOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(false); setEditItem(null); setForm(emptyForm) }}>Cancel</Button>
          <Button variant="contained" onClick={() => upsertMutation.mutate(editItem ? { ...form, id: editItem.id || editItem._id } : form)} disabled={!form.clientName || upsertMutation.isPending}>
            {upsertMutation.isPending ? <CircularProgress size={20} /> : (editItem ? 'Update' : 'Create')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={archiveDialog} onClose={() => setArchiveDialog(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Archive</DialogTitle>
        <DialogContent>
          <DialogContentText>Are you sure you want to archive this client?</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setArchiveDialog(false)}>Cancel</Button>
          <Button color="warning" variant="contained" onClick={() => archiveMutation.mutate(archiveId)} disabled={archiveMutation.isPending}>
            {archiveMutation.isPending ? <CircularProgress size={20} /> : 'Archive'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ pt: 3 }}>{children}</Box> : null
}

const FIELD_LABELS = {
  directorName: 'Director Name', shareholderName: 'Shareholder Name',
  shareholderType: 'Shareholder Type', numberOfShares: 'Shares',
  sharePercentage: 'Share %', investmentAmount: 'Investment Amount',
  linkedToDirector: 'Linked Director ID',
  din: 'DIN', pan: 'PAN', aadhaar: 'Aadhaar', dob: 'Date of Birth',
  mobile: 'Mobile', phone: 'Phone', email: 'Email',
  nationality: 'Nationality', fatherName: 'Father Name',
  gender: 'Gender', occupation: 'Occupation',
  passportNumber: 'Passport Number',
  residentialAddress: 'Residential Address', address: 'Address',
  status: 'Status',
}

const EXCLUDE_FIELDS = ['id', 'files', 'createdAt', 'updatedAt', 'directorName', 'shareholderName', 'name']

function humanKey(k) {
  return FIELD_LABELS[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())
}

function PersonFields({ data }) {
  const entries = Object.entries(data).filter(([k]) => !EXCLUDE_FIELDS.includes(k) && data[k] !== '' && data[k] != null)
  if (entries.length === 0) return <Typography sx={{ color: '#9ca3af', py: 2 }}>No additional details</Typography>
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 2 }}>
      {entries.map(([k, v]) => (
        <Box key={k}>
          <Typography variant="caption" sx={{ color: '#6b7280', display: 'block', fontWeight: 500 }}>{humanKey(k)}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 500, wordBreak: 'break-word' }}>
            {k === 'dob' && v ? new Date(v).toLocaleDateString() : String(v)}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

export function ClientDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState(0)

  const { data: client, isLoading: clientLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => api(`/clients/${id}`),
  })

  const [editForm, setEditForm] = useState(null)

  const updateMutation = useMutation({
    mutationFn: (data) => api(`/clients/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      enqueueSnackbar('Client updated', { variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['client', id] })
      queryClient.invalidateQueries({ queryKey: ['clients'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const [revertDialog, setRevertDialog] = useState(false)

  const revertMutation = useMutation({
    mutationFn: () => api(`/clients/${id}/revert`, { method: 'POST' }),
    onSuccess: async (data) => {
      enqueueSnackbar(data?.message || 'Client reverted to company', { variant: 'success' })
      setRevertDialog(false)
      await queryClient.invalidateQueries({ queryKey: ['clients'] })
      await queryClient.invalidateQueries({ queryKey: ['companies'] })
      navigate('/clients')
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const DOC_TYPES_UPLOAD = ['PAN Card', 'Aadhaar Card', 'Passport', 'Photo', 'Utility Bill', 'Rent Agreement', 'NOC', 'Bank Statement', 'GST Certificate', 'Other']
  const [uploadDocDialog, setUploadDocDialog] = useState(false)
  const [uploadDocType, setUploadDocType] = useState(DOC_TYPES_UPLOAD[0])
  const [uploadDocFile, setUploadDocFile] = useState(null)

  const uploadDocMutation = useMutation({
    mutationFn: async () => {
      const companyName = client?.convertedFromCompany
      if (!companyName || !uploadDocFile) throw new Error('No company linked or no file selected')
      const fd = new FormData()
      fd.append('scope', 'kyc')
      fd.append('files', uploadDocFile)
      await api(`/companies/${encodeURIComponent(companyName)}/upload`, { method: 'POST', body: fd })
      const filePath = `KYC/${uploadDocFile.name}`
      return api(`/companies/${encodeURIComponent(companyName)}/documents`, {
        method: 'POST',
        body: JSON.stringify({ docType: uploadDocType, filePath, status: 'Uploaded' })
      })
    },
    onSuccess: () => {
      enqueueSnackbar('Document uploaded', { variant: 'success' })
      setUploadDocDialog(false)
      setUploadDocFile(null)
      setUploadDocType(DOC_TYPES_UPLOAD[0])
      queryClient.invalidateQueries({ queryKey: ['client-documents', id] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const { data: services } = useQuery({
    queryKey: ['client-services', id],
    queryFn: () => api(`/clients/${id}/services`),
    enabled: tab === 1,
  })

  const { data: documents } = useQuery({
    queryKey: ['client-documents', id],
    queryFn: () => {
      const companyName = client?.convertedFromCompany
      if (companyName) return api(`/companies/${encodeURIComponent(companyName)}/documents`)
      return api(`/clients/${id}/documents`)
    },
    enabled: tab === 2 && !!client,
  })

  const { data: directors } = useQuery({
    queryKey: ['client-directors', id],
    queryFn: () => {
      const companyName = client?.convertedFromCompany
      if (companyName) return api(`/companies/${encodeURIComponent(companyName)}/directors`)
      return api(`/clients/${id}/directors`)
    },
    enabled: tab === 3 && !!client,
  })

  const { data: shareholders } = useQuery({
    queryKey: ['client-shareholders', id],
    queryFn: () => {
      const companyName = client?.convertedFromCompany
      if (companyName) return api(`/companies/${encodeURIComponent(companyName)}/shareholders`)
      return api(`/clients/${id}/shareholders`)
    },
    enabled: tab === 4 && !!client,
  })

  const { data: payments } = useQuery({
    queryKey: ['client-payments', id],
    queryFn: () => api(`/clients/${id}/payments`),
    enabled: tab === 5,
  })

  const { data: workflow } = useQuery({
    queryKey: ['client-workflow', id],
    queryFn: () => api(`/clients/${id}/workflow`),
    enabled: tab === 6,
  })

  if (editForm === null && client) {
    setEditForm({
      clientName: client.clientName || '',
      mobile: client.mobile || '',
      email: client.email || '',
      clientType: client.clientType || '',
      assignedExecutive: client.assignedExecutive || '',
      status: client.status || 'Active',
    })
  }

  if (clientLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/clients')}>Back</Button>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          {client?.clientName || 'Client Detail'}
        </Typography>
        {client?.status && <Chip label={client.status} size="small" color={client.status === 'Active' ? 'success' : client.status === 'Inactive' ? 'warning' : 'default'} />}
        {client?.convertedFromCompany && (
          <Chip 
            label={`✓ Converted from: ${client.convertedFromCompany}`} 
            size="small" 
            sx={{ 
              bgcolor: '#00D5C0', 
              color: '#fff',
              fontWeight: 600 
            }} 
          />
        )}
        {client?.verificationCompletedAt && (
          <Chip 
            label={`Verified: ${new Date(client.verificationCompletedAt).toLocaleDateString()}`} 
            size="small" 
            sx={{ 
              bgcolor: '#22C55E', 
              color: '#fff',
              fontWeight: 500 
            }} 
          />
        )}
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} TabIndicatorProps={{ sx: { backgroundColor: '#00D5C0' } }}>
          <Tab label="Overview" />
          <Tab label="Services" />
          <Tab label="Documents" />
          <Tab label="Directors" />
          <Tab label="Shareholders" />
          <Tab label="Payments" />
          <Tab label="Workflow" />
        </Tabs>
      </Box>

      <TabPanel value={tab} index={0}>
        <Paper sx={{ p: 3, maxWidth: 600 }}>
          {editForm && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField label="Client Name" value={editForm.clientName} onChange={(e) => setEditForm({ ...editForm, clientName: e.target.value })} />
              <TextField label="Mobile" value={editForm.mobile} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} />
              <TextField label="Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
              <TextField label="Client Type" select value={editForm.clientType} onChange={(e) => setEditForm({ ...editForm, clientType: e.target.value })}>
                {clientTypeOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
              </TextField>
              <TextField label="Assigned Executive" value={editForm.assignedExecutive} onChange={(e) => setEditForm({ ...editForm, assignedExecutive: e.target.value })} />
              <TextField label="Status" select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                {statusOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
              </TextField>
              <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
                <Button variant="contained" onClick={() => updateMutation.mutate(editForm)} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? <CircularProgress size={20} /> : 'Save'}
                </Button>
                <Button variant="outlined" onClick={() => setEditForm({
                  clientName: client.clientName || '',
                  mobile: client.mobile || '',
                  email: client.email || '',
                  clientType: client.clientType || '',
                  assignedExecutive: client.assignedExecutive || '',
                  status: client.status || 'Active',
                })}>Reset</Button>
                {client?.convertedFromCompany && (
                  <Button color="warning" variant="outlined" startIcon={<Undo />} onClick={() => setRevertDialog(true)}>
                    Revert to Company
                  </Button>
                )}
              </Box>
            </Box>
          )}
        </Paper>
      </TabPanel>

      <TabPanel value={tab} index={1}>
        <Paper sx={{ p: 3 }}>
          {services ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Service</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Assigned To</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Start Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {services.length === 0 ? (
                    <TableRow><TableCell colSpan={4} align="center" sx={{ color: '#9ca3af', py: 4 }}>No services found</TableCell></TableRow>
                  ) : services.map((s, i) => (
                    <TableRow key={s.id || i}>
                      <TableCell>{s.serviceName || s.service}</TableCell>
                      <TableCell>{s.status ? <Chip label={s.status} size="small" /> : '-'}</TableCell>
                      <TableCell>{s.assignedTo || '-'}</TableCell>
                      <TableCell>{s.startDate ? new Date(s.startDate).toLocaleDateString() : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : <CircularProgress size={24} />}
        </Paper>
      </TabPanel>

      <TabPanel value={tab} index={2}>
        <Paper sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>KYC Documents</Typography>
            {client?.convertedFromCompany && (
              <Button variant="contained" startIcon={<CloudUpload />} size="small" onClick={() => { setUploadDocDialog(true); setUploadDocFile(null); setUploadDocType(DOC_TYPES_UPLOAD[0]) }}>
                Upload Document
              </Button>
            )}
          </Box>
          {documents ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Document</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Submitted</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {documents.length === 0 ? (
                    <TableRow><TableCell colSpan={4} align="center" sx={{ color: '#9ca3af', py: 4 }}>No documents found</TableCell></TableRow>
                  ) : documents.map((d, i) => (
                    <TableRow key={d.id || i}>
                      <TableCell>{d.docType || d.documentName || d.name}</TableCell>
                      <TableCell>
                        {d.status === 'Verified' ? <Chip label="Verified" size="small" color="success" />
                          : d.status === 'Pending' ? <Chip label="Pending" size="small" color="warning" />
                          : <Chip label={d.status || 'N/A'} size="small" />}
                      </TableCell>
                      <TableCell>
                        <Checkbox checked={d.submitted} disabled />
                      </TableCell>
                      <TableCell>
                        <Button 
                          size="small" 
                          variant="outlined" 
                          onClick={() => {
                            const companyName = client?.convertedFromCompany;
                            if (companyName) {
                              const filePath = d.filePath || (d.documentName || d.name ? `KYC/${d.documentName || d.name}` : null);
                              if (filePath) {
                                window.open(`/api/companies/${encodeURIComponent(companyName)}/file?path=${encodeURIComponent(filePath)}`, '_blank');
                              } else {
                                alert('This document has no file attached.');
                              }
                            }
                          }}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : <CircularProgress size={24} />}
        </Paper>
      </TabPanel>

      <TabPanel value={tab} index={3}>
        <Paper sx={{ p: 3 }}>
          {directors ? (
            <Box>
              {directors.length === 0 ? (
                <Typography align="center" sx={{ color: '#9ca3af', py: 4 }}>No directors found</Typography>
              ) : directors.map((director, i) => (
                <Accordion key={director.id || i} defaultExpanded={i === 0} sx={{ mb: 1.5, borderRadius: '8px !important', '&:before': { display: 'none' }, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
                  <AccordionSummary expandIcon={<ExpandMore />} sx={{ borderRadius: 2, '&.Mui-expanded': { borderBottom: '1px solid #f0f0f0' } }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {director.name || director.directorName}
                    </Typography>
                    {director.files?.length > 0 && (
                      <Chip label={`${director.files.length} doc${director.files.length > 1 ? 's' : ''}`} size="small" sx={{ ml: 1.5, bgcolor: '#F0FDFA', color: '#00D5C0', fontWeight: 600 }} />
                    )}
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 2 }}>
                    <PersonFields data={director} />
                    {director.files && director.files.length > 0 && (
                      <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid #f0f0f0' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: '#374151' }}>
                          Documents
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          {director.files.map((fileName, fileIdx) => (
                            <Button
                              key={fileIdx}
                              size="small"
                              variant="outlined"
                              onClick={() => {
                                const companyName = client?.convertedFromCompany;
                                const directorName = director.name || director.directorName;
                                if (companyName && directorName) {
                                  const url = `/api/companies/${encodeURIComponent(companyName)}/file?path=Directors/${encodeURIComponent(directorName)}/${encodeURIComponent(fileName)}`;
                                  window.open(url, '_blank');
                                }
                              }}
                              sx={{ textTransform: 'none' }}
                            >
                              📄 {fileName.length > 30 ? fileName.substring(0, 30) + '...' : fileName}
                            </Button>
                          ))}
                        </Box>
                      </Box>
                    )}
                  </AccordionDetails>
                </Accordion>
              ))}
            </Box>
          ) : <CircularProgress size={24} />}
        </Paper>
      </TabPanel>

      <TabPanel value={tab} index={4}>
        <Paper sx={{ p: 3 }}>
          {shareholders ? (
            <Box>
              {shareholders.length === 0 ? (
                <Typography align="center" sx={{ color: '#9ca3af', py: 4 }}>No shareholders found</Typography>
              ) : shareholders.map((shareholder, i) => (
                <Accordion key={shareholder.id || i} defaultExpanded={i === 0} sx={{ mb: 1.5, borderRadius: '8px !important', '&:before': { display: 'none' }, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
                  <AccordionSummary expandIcon={<ExpandMore />} sx={{ borderRadius: 2, '&.Mui-expanded': { borderBottom: '1px solid #f0f0f0' } }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {shareholder.name || shareholder.shareholderName}
                    </Typography>
                    {shareholder.files?.length > 0 && (
                      <Chip label={`${shareholder.files.length} doc${shareholder.files.length > 1 ? 's' : ''}`} size="small" sx={{ ml: 1.5, bgcolor: '#F0FDFA', color: '#00D5C0', fontWeight: 600 }} />
                    )}
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 2 }}>
                    <PersonFields data={shareholder} />
                    {shareholder.files && shareholder.files.length > 0 && (
                      <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid #f0f0f0' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: '#374151' }}>
                          Documents
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          {shareholder.files.map((fileName, fileIdx) => (
                            <Button
                              key={fileIdx}
                              size="small"
                              variant="outlined"
                              onClick={() => {
                                const companyName = client?.convertedFromCompany;
                                const shareholderName = shareholder.name || shareholder.shareholderName;
                                if (companyName && shareholderName) {
                                  const url = `/api/companies/${encodeURIComponent(companyName)}/file?path=Shareholders/${encodeURIComponent(shareholderName)}/${encodeURIComponent(fileName)}`;
                                  window.open(url, '_blank');
                                }
                              }}
                              sx={{ textTransform: 'none' }}
                            >
                              📄 {fileName.length > 30 ? fileName.substring(0, 30) + '...' : fileName}
                            </Button>
                          ))}
                        </Box>
                      </Box>
                    )}
                  </AccordionDetails>
                </Accordion>
              ))}
            </Box>
          ) : <CircularProgress size={24} />}
        </Paper>
      </TabPanel>

      <TabPanel value={tab} index={5}>
        <Paper sx={{ p: 3 }}>
          {payments ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Invoice</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Amount</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {payments.length === 0 ? (
                    <TableRow><TableCell colSpan={4} align="center" sx={{ color: '#9ca3af', py: 4 }}>No payments found</TableCell></TableRow>
                  ) : payments.map((p, i) => (
                    <TableRow key={p.id || i}>
                      <TableCell>{p.invoice || p.invoiceId || '-'}</TableCell>
                      <TableCell>{p.amount ? `\u20b9${p.amount}` : '-'}</TableCell>
                      <TableCell>{p.date ? new Date(p.date).toLocaleDateString() : '-'}</TableCell>
                      <TableCell>
                        {p.status === 'Paid' ? <Chip label="Paid" size="small" color="success" />
                          : p.status === 'Pending' ? <Chip label="Pending" size="small" color="warning" />
                          : p.status === 'Overdue' ? <Chip label="Overdue" size="small" color="error" />
                          : <Chip label={p.status || '-'} size="small" />}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : <CircularProgress size={24} />}
        </Paper>
      </TabPanel>

      <TabPanel value={tab} index={6}>
        <Paper sx={{ p: 3 }}>
          {workflow ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Stage</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Assigned To</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Due Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {workflow.length === 0 ? (
                    <TableRow><TableCell colSpan={4} align="center" sx={{ color: '#9ca3af', py: 4 }}>No workflow stages found</TableCell></TableRow>
                  ) : workflow.map((w, i) => (
                    <TableRow key={w.id || i}>
                      <TableCell>{w.stage || w.stageName}</TableCell>
                      <TableCell>
                        {w.status === 'Completed' ? <Chip label="Completed" size="small" color="success" />
                          : w.status === 'In Progress' ? <Chip label="In Progress" size="small" color="info" />
                          : w.status === 'Pending' ? <Chip label="Pending" size="small" color="warning" />
                          : <Chip label={w.status || '-'} size="small" />}
                      </TableCell>
                      <TableCell>{w.assignedTo || '-'}</TableCell>
                      <TableCell>{w.dueDate ? new Date(w.dueDate).toLocaleDateString() : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : <CircularProgress size={24} />}
        </Paper>
      </TabPanel>

      {/* Revert to Company Dialog */}
      <Dialog open={revertDialog} onClose={() => setRevertDialog(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Revert Client to Standalone?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will unlink the client from <strong>{client?.convertedFromCompany}</strong>. 
            The company data will remain intact. You can re-link later if needed.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRevertDialog(false)}>Cancel</Button>
          <Button color="warning" variant="contained" onClick={() => revertMutation.mutate()} disabled={revertMutation.isPending}>
            {revertMutation.isPending ? <CircularProgress size={20} /> : 'Revert'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Upload Document Dialog */}
      <Dialog open={uploadDocDialog} onClose={() => setUploadDocDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Upload KYC Document</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField select label="Document Type" fullWidth value={uploadDocType} onChange={(e) => setUploadDocType(e.target.value)}>
              {DOC_TYPES_UPLOAD.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </TextField>
            <Button variant="outlined" component="label" fullWidth sx={{ justifyContent: 'flex-start', textTransform: 'none', py: 1.5 }}>
              {uploadDocFile ? uploadDocFile.name : 'Choose File'}
              <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setUploadDocFile(e.target.files?.[0] || null)} />
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setUploadDocDialog(false); setUploadDocFile(null) }}>Cancel</Button>
          <Button variant="contained" onClick={() => uploadDocMutation.mutate()} disabled={!uploadDocFile || uploadDocMutation.isPending}>
            {uploadDocMutation.isPending ? <CircularProgress size={20} /> : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

