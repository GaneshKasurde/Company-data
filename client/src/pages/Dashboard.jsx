import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box, Typography, Grid, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, MenuItem, CircularProgress, Paper, Chip,
  List, ListItem, ListItemIcon, ListItemText, Divider,
} from '@mui/material'
import {
  People, Business, Folder, Verified, Payment, Assignment, CheckCircle,
  Warning, PersonAdd, BusinessCenter, CloudUpload, Receipt, NoteAdd,
  Schedule,
} from '@mui/icons-material'
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import StatCard from '../components/StatCard'
import { api } from '../api/client'

const PIE_COLORS = ['#00D5C0', '#5B5BF7', '#22C55E', '#F59E0B', '#EF4444']

const sourceOptions = ['Website', 'Referral', 'Social Media', 'Cold Call', 'Walk-in', 'Other']
const serviceOptions = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'GST', 'Trademark', 'FSSAI', 'MSME', 'IEC']
const leadStatusOptions = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost']
const clientTypeOptions = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'Individual']
const clientStatusOptions = ['Active', 'Inactive', 'Archived']
const serviceTypeOptions = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'GST', 'Trademark', 'FSSAI', 'MSME', 'IEC', 'Incorporation', 'Compliance']
const packageOptions = ['Basic', 'Standard', 'Premium']
const priorityOptions = ['Low', 'Medium', 'High', 'Urgent']
const teamOptions = ['Compliance', 'MCA', 'Accounts', 'Verification']

const chartPaperSx = {
  elevation: 0,
  sx: {
    bgcolor: '#fff',
    borderRadius: '16px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.06), 0 2px 10px rgba(0,0,0,0.04)',
    p: 2.5,
    height: 350,
  },
}

const quickActions = [
  { label: 'New Lead', icon: <PersonAdd />, color: '#5B5BF7', dialog: 'lead' },
  { label: 'New Client', icon: <BusinessCenter />, color: '#4F8EF7', dialog: 'client' },
  { label: 'Upload Documents', icon: <CloudUpload />, color: '#22C55E', dialog: 'upload' },
  { label: 'Generate Invoice', icon: <Receipt />, color: '#F59E0B', dialog: 'invoice' },
  { label: 'Create Service Request', icon: <NoteAdd />, color: '#5B5BF7', dialog: 'sr' },
]

const upcomingTasks = [
  { name: 'Pending KYC Review', due: 'Today', priority: 'high', color: '#EF4444' },
  { name: 'Expiring Documents', due: 'In 3 days', priority: 'medium', color: '#F59E0B' },
  { name: 'Payment Due', due: 'In 1 week', priority: 'low', color: '#22C55E' },
  { name: 'Pending Verification', due: 'Tomorrow', priority: 'high', color: '#EF4444' },
]

export default function Dashboard() {
  const navigate = useNavigate()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()

  const [leadDialog, setLeadDialog] = useState(false)
  const [clientDialog, setClientDialog] = useState(false)
  const [uploadDialog, setUploadDialog] = useState(false)
  const [invoiceDialog, setInvoiceDialog] = useState(false)
  const [srDialog, setSrDialog] = useState(false)

  const [leadForm, setLeadForm] = useState({
    leadName: '', mobile: '', email: '', source: '', serviceInterested: '',
    assignedExecutive: '', status: 'New',
  })
  const [clientForm, setClientForm] = useState({
    clientName: '', mobile: '', email: '', clientType: '',
    assignedExecutive: '', status: 'Active',
  })
  const [invoiceForm, setInvoiceForm] = useState({
    clientName: '', amount: '', gstAmount: '', totalAmount: '',
    invoiceDate: new Date().toISOString().split('T')[0],
  })
  const [srForm, setSrForm] = useState(() => ({
    serviceRequestNumber: 'SR-' + Date.now(),
    serviceType: '', package: '', priority: '', assignedTeam: '', clientId: '',
  }))
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadCompany, setUploadCompany] = useState('')

  const { data: companiesList } = useQuery({
    queryKey: ['companies-list'],
    queryFn: () => api('/companies'),
  })

  const { data: clientsList } = useQuery({
    queryKey: ['clients-list'],
    queryFn: () => api('/clients'),
  })

  const { data: kpi, isLoading: kpiLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api('/dashboard'),
  })

  const { data: monthlyData } = useQuery({
    queryKey: ['reports-clients'],
    queryFn: async () => {
      const res = await api('/reports/clients')
      if (Array.isArray(res)) return res.map((item) => ({ month: item.month, count: item.count }))
      if (res.clients?.length) return res.clients.map((c) => ({ month: new Date(c.createdAt).toLocaleString('default', { month: 'short' }), count: 1 }))
      return []
    },
  })

  const { data: serviceData } = useQuery({
    queryKey: ['reports-services'],
    queryFn: async () => {
      const res = await api('/reports/services')
      const byType = res.byType || res
      return Object.entries(byType).map(([service, count]) => ({ service, count }))
    },
  })

  const { data: pendingCases } = useQuery({
    queryKey: ['reports-pending'],
    queryFn: async () => {
      const res = await api('/reports/services')
      const byStatus = res.byStatus || {}
      if (Object.keys(byStatus).length === 0) return []
      return Object.entries(byStatus).map(([stage, count]) => ({ stage, count }))
    },
  })

  const { data: teamData } = useQuery({
    queryKey: ['reports-team'],
    queryFn: async () => {
      const res = await api('/reports/team')
      if (Array.isArray(res)) return res.map((item) => ({ team: item.team, count: item.count }))
      return Object.entries(res).map(([team, count]) => ({ team, count }))
    },
  })

  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ['audit'],
    queryFn: () => api('/audit?limit=20'),
  })

  const createLeadMutation = useMutation({
    mutationFn: (data) => api('/leads', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      enqueueSnackbar('Lead created successfully', { variant: 'success' })
      setLeadDialog(false)
      setLeadForm({ leadName: '', mobile: '', email: '', source: '', serviceInterested: '', assignedExecutive: '', status: 'New' })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const createClientMutation = useMutation({
    mutationFn: (data) => api('/clients', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      enqueueSnackbar('Client created successfully', { variant: 'success' })
      setClientDialog(false)
      setClientForm({ clientName: '', mobile: '', email: '', clientType: '', assignedExecutive: '', status: 'Active' })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const uploadMutation = useMutation({
    mutationFn: ({ companyName, formData }) => api(`/companies/${encodeURIComponent(companyName)}/upload`, { method: 'POST', body: formData }),
    onSuccess: () => {
      enqueueSnackbar('Documents uploaded successfully', { variant: 'success' })
      setUploadDialog(false)
      setSelectedFile(null)
      setUploadCompany('')
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const invoiceMutation = useMutation({
    mutationFn: (data) => api('/invoices', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      enqueueSnackbar('Invoice generated successfully', { variant: 'success' })
      setInvoiceDialog(false)
      setInvoiceForm({ clientName: '', amount: '', gstAmount: '', totalAmount: '', invoiceDate: new Date().toISOString().split('T')[0] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const createSRMutation = useMutation({
    mutationFn: (data) => api('/service-requests', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      enqueueSnackbar('Service request created successfully', { variant: 'success' })
      setSrDialog(false)
      setSrForm({ serviceRequestNumber: 'SR-' + Date.now(), serviceType: '', package: '', priority: '', assignedTeam: '', clientId: '' })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const kpiCards = [
    { label: 'Total Leads', value: kpi?.totalLeads ?? 0, trend: kpi?.leadTrend, color: '#5B5BF7', icon: <People />, onClick: () => navigate('/leads') },
    { label: 'Active Clients', value: kpi?.activeClients ?? 0, trend: kpi?.clientTrend, color: '#4F8EF7', icon: <Business />, onClick: () => navigate('/clients') },
    { label: 'Pending KYC', value: kpi?.pendingKYC ?? 0, trend: kpi?.kycTrend, color: '#F5A623', icon: <Folder />, onClick: () => navigate('/companies') },
    { label: 'Pending Verification', value: kpi?.pendingVerification ?? 0, trend: kpi?.verificationTrend, color: '#FF8A3D', icon: <Verified />, onClick: () => navigate('/companies') },
    { label: 'Pending Payments', value: kpi?.pendingPayments ?? 0, trend: kpi?.paymentTrend, color: '#FF5E5E', icon: <Payment />, onClick: () => navigate('/clients') },
    { label: 'Active Cases', value: kpi?.activeCases ?? 0, trend: kpi?.casesTrend, color: '#00D5C0', icon: <Assignment />, onClick: () => navigate('/companies') },
    { label: 'Completed Cases', value: kpi?.completedCases ?? 0, trend: kpi?.completedTrend, color: '#22C55E', icon: <CheckCircle />, onClick: () => navigate('/companies') },
    { label: 'Expiring Documents', value: kpi?.expiringDocuments ?? 0, trend: kpi?.expiringTrend, color: '#EC4899', icon: <Warning />, onClick: () => navigate('/companies') },
  ]

  const handleQuickAction = (dialog) => {
    if (dialog === 'lead') setLeadDialog(true)
    else if (dialog === 'client') setClientDialog(true)
    else if (dialog === 'upload') setUploadDialog(true)
    else if (dialog === 'invoice') setInvoiceDialog(true)
    else if (dialog === 'sr') setSrDialog(true)
  }

  return (
    <Box sx={{ px: 1 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3, color: '#1E293B' }}>Dashboard</Typography>

      {kpiLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
      ) : (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {kpiCards.map((card) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={card.label}>
              <StatCard {...card} />
            </Grid>
          ))}
        </Grid>
      )}

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 4 }}>
        {quickActions.map((action) => (
          <Paper
            key={action.label}
            onClick={() => handleQuickAction(action.dialog)}
            sx={{
              height: 70,
              borderRadius: '16px',
              bgcolor: '#fff',
              border: '1px solid #F1F5F9',
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 2.5,
              cursor: 'pointer',
              flex: '1 1 auto',
              minWidth: 160,
              maxWidth: 240,
              transition: 'all 0.2s ease',
              '&:hover': { borderColor: '#00D5C0', boxShadow: '0 4px 12px rgba(0,213,192,0.12)' },
            }}
          >
            <Box sx={{
              width: 36, height: 36, borderRadius: '10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              bgcolor: `${action.color}15`, color: action.color,
              '& .MuiSvgIcon-root': { fontSize: 20 },
            }}>
              {action.icon}
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1E293B', whiteSpace: 'nowrap' }}>
              {action.label}
            </Typography>
          </Paper>
        ))}
      </Box>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper {...chartPaperSx}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: '#1E293B' }}>Monthly Registrations</Typography>
            {monthlyData ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 14px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="count" fill="#00D5C0" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
            )}
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper {...chartPaperSx}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: '#1E293B' }}>Service Distribution</Typography>
            {serviceData ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={serviceData} dataKey="count" nameKey="service" cx="50%" cy="50%" outerRadius={100} label>
                    {serviceData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 14px rgba(0,0,0,0.1)' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
            )}
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper {...chartPaperSx}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: '#1E293B' }}>Pending Cases by Stage</Typography>
            {pendingCases ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={pendingCases} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                  <YAxis dataKey="stage" type="category" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 14px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="count" fill="#F59E0B" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
            )}
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper {...chartPaperSx}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: '#1E293B' }}>Team Performance</Typography>
            {teamData ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={teamData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="team" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 14px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="count" fill="#5B5BF7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper sx={{
            bgcolor: '#fff', borderRadius: '16px',
            boxShadow: '0 1px 4px rgba(0,0,0,0.06), 0 2px 10px rgba(0,0,0,0.04)',
            p: 2.5, height: 380, display: 'flex', flexDirection: 'column',
          }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: '#1E293B' }}>Recent Activity</Typography>
            <Box sx={{ flex: 1, overflow: 'auto' }}>
              {activityLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
              ) : activityData?.length > 0 ? (
                <List disablePadding>
                  {(activityData || []).slice(0, 20).map((item, idx) => (
                    <Box key={item._id || idx}>
                      {idx > 0 && <Divider component="li" sx={{ borderColor: '#F1F5F9' }} />}
                      <ListItem disablePadding sx={{ py: 1.25, px: 0 }}>
                        <ListItemIcon sx={{ minWidth: 40 }}>
                          <Box sx={{
                            width: 32, height: 32, borderRadius: '8px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            bgcolor: '#F1F5F9', color: '#5B5BF7',
                            '& .MuiSvgIcon-root': { fontSize: 18 },
                          }}>
                            <Schedule />
                          </Box>
                        </ListItemIcon>
                        <ListItemText
                          primary={
                            <Typography variant="body2" sx={{ fontWeight: 500, color: '#1E293B' }}>
                              {item.action || item.description || item.type || 'Activity'}
                            </Typography>
                          }
                          secondary={
                            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                              {item.createdAt ? new Date(item.createdAt).toLocaleString() : item.timestamp || ''}
                            </Typography>
                          }
                        />
                      </ListItem>
                    </Box>
                  ))}
                </List>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                  <Typography variant="body2" sx={{ color: '#94A3B8' }}>No recent activity</Typography>
                </Box>
              )}
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{
            bgcolor: '#fff', borderRadius: '16px',
            boxShadow: '0 1px 4px rgba(0,0,0,0.06), 0 2px 10px rgba(0,0,0,0.04)',
            p: 2.5, height: 380, display: 'flex', flexDirection: 'column',
          }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: '#1E293B' }}>Upcoming Tasks</Typography>
            <Box sx={{ flex: 1, overflow: 'auto' }}>
              <List disablePadding>
                {upcomingTasks.map((task, idx) => (
                  <Box key={task.name}>
                    {idx > 0 && <Divider sx={{ borderColor: '#F1F5F9', my: 0.5 }} />}
                    <ListItem disablePadding sx={{ py: 1.25, px: 0 }}>
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: task.color }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Typography variant="body2" sx={{ fontWeight: 500, color: '#1E293B' }}>
                            {task.name}
                          </Typography>
                        }
                        secondary={
                          <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                            Due {task.due}
                          </Typography>
                        }
                      />
                      <Chip
                        label={task.priority}
                        size="small"
                        sx={{
                          height: 22, fontSize: 11, fontWeight: 600,
                          bgcolor: `${task.color}18`,
                          color: task.color,
                          textTransform: 'capitalize',
                          borderRadius: '6px',
                        }}
                      />
                    </ListItem>
                  </Box>
                ))}
              </List>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={leadDialog} onClose={() => setLeadDialog(false)} maxWidth="sm" fullWidth
        sx={{ '& .MuiDialog-paper': { borderRadius: '24px' } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Create Lead</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Lead Name" value={leadForm.leadName} onChange={(e) => setLeadForm({ ...leadForm, leadName: e.target.value })} required />
            <TextField label="Mobile" value={leadForm.mobile} onChange={(e) => setLeadForm({ ...leadForm, mobile: e.target.value })} />
            <TextField label="Email" type="email" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} />
            <TextField label="Source" select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })}>
              {sourceOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Service Interested" select value={leadForm.serviceInterested} onChange={(e) => setLeadForm({ ...leadForm, serviceInterested: e.target.value })}>
              {serviceOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Assigned Executive" value={leadForm.assignedExecutive} onChange={(e) => setLeadForm({ ...leadForm, assignedExecutive: e.target.value })} />
            <TextField label="Status" select value={leadForm.status} onChange={(e) => setLeadForm({ ...leadForm, status: e.target.value })}>
              {leadStatusOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLeadDialog(false)} sx={{ color: '#64748B' }}>Cancel</Button>
          <Button variant="contained" onClick={() => createLeadMutation.mutate(leadForm)} disabled={!leadForm.leadName || createLeadMutation.isPending}
            sx={{ bgcolor: '#00D5C0', '&:hover': { bgcolor: '#00B8A8' }, borderRadius: '12px' }}>
            {createLeadMutation.isPending ? <CircularProgress size={20} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={clientDialog} onClose={() => setClientDialog(false)} maxWidth="sm" fullWidth
        sx={{ '& .MuiDialog-paper': { borderRadius: '24px' } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Create Client</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Client Name" value={clientForm.clientName} onChange={(e) => setClientForm({ ...clientForm, clientName: e.target.value })} required />
            <TextField label="Mobile" value={clientForm.mobile} onChange={(e) => setClientForm({ ...clientForm, mobile: e.target.value })} />
            <TextField label="Email" type="email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} />
            <TextField label="Client Type" select value={clientForm.clientType} onChange={(e) => setClientForm({ ...clientForm, clientType: e.target.value })}>
              {clientTypeOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Assigned Executive" value={clientForm.assignedExecutive} onChange={(e) => setClientForm({ ...clientForm, assignedExecutive: e.target.value })} />
            <TextField label="Status" select value={clientForm.status} onChange={(e) => setClientForm({ ...clientForm, status: e.target.value })}>
              {clientStatusOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClientDialog(false)} sx={{ color: '#64748B' }}>Cancel</Button>
          <Button variant="contained" onClick={() => createClientMutation.mutate(clientForm)} disabled={!clientForm.clientName || createClientMutation.isPending}
            sx={{ bgcolor: '#5B5BF7', '&:hover': { bgcolor: '#4A4AD6' }, borderRadius: '12px' }}>
            {createClientMutation.isPending ? <CircularProgress size={20} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={uploadDialog} onClose={() => setUploadDialog(false)} maxWidth="sm" fullWidth
        sx={{ '& .MuiDialog-paper': { borderRadius: '24px' } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Upload Documents</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField select label="Company" value={uploadCompany} onChange={(e) => setUploadCompany(e.target.value)} required>
              {(companiesList || []).map((c) => <MenuItem key={c.name || c} value={c.name || c}>{c.name || c}</MenuItem>)}
            </TextField>
            <input
              type="file"
              multiple
              onChange={(e) => setSelectedFile(e.target.files)}
              style={{ width: '100%' }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploadDialog(false)} sx={{ color: '#64748B' }}>Cancel</Button>
          <Button variant="contained" onClick={() => {
            if (selectedFile && uploadCompany) {
              const fd = new FormData()
              fd.append('scope', 'company')
              Array.from(selectedFile).forEach((f) => fd.append('files', f))
              uploadMutation.mutate({ companyName: uploadCompany, formData: fd })
            }
          }} disabled={!selectedFile || !uploadCompany || uploadMutation.isPending}
            sx={{ bgcolor: '#22C55E', '&:hover': { bgcolor: '#1DAF50' }, borderRadius: '12px' }}>
            {uploadMutation.isPending ? <CircularProgress size={20} /> : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={invoiceDialog} onClose={() => setInvoiceDialog(false)} maxWidth="sm" fullWidth
        sx={{ '& .MuiDialog-paper': { borderRadius: '24px' } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Generate Invoice</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Client Name" value={invoiceForm.clientName} onChange={(e) => setInvoiceForm({ ...invoiceForm, clientName: e.target.value })} required />
            <TextField label="Amount" type="number" value={invoiceForm.amount} onChange={(e) => {
              const amt = parseFloat(e.target.value) || 0
              const gst = amt * 0.18
              setInvoiceForm({ ...invoiceForm, amount: e.target.value, gstAmount: gst.toFixed(2), totalAmount: (amt + gst).toFixed(2) })
            }} />
            <TextField label="GST (18%)" value={invoiceForm.gstAmount} slotProps={{ input: { readOnly: true } }} />
            <TextField label="Total Amount" value={invoiceForm.totalAmount} slotProps={{ input: { readOnly: true } }} />
            <TextField label="Invoice Date" type="date" value={invoiceForm.invoiceDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceDate: e.target.value })} InputLabelProps={{ shrink: true }} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInvoiceDialog(false)} sx={{ color: '#64748B' }}>Cancel</Button>
          <Button variant="contained" onClick={() => invoiceMutation.mutate({
            ...invoiceForm,
            invoiceNumber: 'INV-' + Date.now(),
            invoiceDate: invoiceForm.invoiceDate || new Date().toISOString().split('T')[0],
            serviceType: 'General',
            status: 'draft',
          })} disabled={!invoiceForm.clientName || !invoiceForm.amount || invoiceMutation.isPending}
            sx={{ bgcolor: '#F59E0B', '&:hover': { bgcolor: '#D9800A' }, borderRadius: '12px' }}>
            {invoiceMutation.isPending ? <CircularProgress size={20} /> : 'Generate'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={srDialog} onClose={() => setSrDialog(false)} maxWidth="sm" fullWidth
        sx={{ '& .MuiDialog-paper': { borderRadius: '24px' } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Create Service Request</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField label="Service Request Number" value={srForm.serviceRequestNumber} slotProps={{ input: { readOnly: true } }} />
            <TextField label="Service Type" select value={srForm.serviceType} onChange={(e) => setSrForm({ ...srForm, serviceType: e.target.value })} required>
              {serviceTypeOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Package" select value={srForm.package} onChange={(e) => setSrForm({ ...srForm, package: e.target.value })} required>
              {packageOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Priority" select value={srForm.priority} onChange={(e) => setSrForm({ ...srForm, priority: e.target.value })} required>
              {priorityOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Assigned Team" select value={srForm.assignedTeam} onChange={(e) => setSrForm({ ...srForm, assignedTeam: e.target.value })} required>
              {teamOptions.map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
            </TextField>
            <TextField label="Client" select value={srForm.clientId} onChange={(e) => setSrForm({ ...srForm, clientId: e.target.value })} required>
              {(clientsList || []).map((c) => <MenuItem key={c._id || c.id || c} value={c._id || c.id || c}>{c.clientName || c.name || c}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSrDialog(false)} sx={{ color: '#64748B' }}>Cancel</Button>
          <Button variant="contained" onClick={() => createSRMutation.mutate(srForm)} disabled={!srForm.serviceType || !srForm.package || !srForm.priority || !srForm.assignedTeam || !srForm.clientId || createSRMutation.isPending}
            sx={{ bgcolor: '#5B5BF7', '&:hover': { bgcolor: '#4A4AD6' }, borderRadius: '12px' }}>
            {createSRMutation.isPending ? <CircularProgress size={20} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
