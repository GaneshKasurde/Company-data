import { useState } from 'react'
import {
  Box, Typography, Paper, Select, MenuItem, FormControl, InputLabel,
  Stepper, Step, StepLabel, StepContent, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Chip, CircularProgress,
  Alert, Snackbar,
} from '@mui/material'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'

const STAGES = [
  'Lead Created',
  'Service Request Created',
  'Information Collection',
  'Document Upload',
  'Document Verification',
  'Invoice Generated',
  'Payment Received',
  'DSC Processing',
  'DIN Processing',
  'Name Approval',
  'Company Filing Started',
  'PAN Application',
  'TAN Application',
  'GST Registration',
  'Certificate Issued',
  'Completed',
]

const statusColor = (status) => {
  if (status === 'completed') return 'success'
  if (status === 'active') return 'info'
  return 'default'
}

const defaultForm = () => ({
  stageName: '',
  assignee: '',
  dueDate: '',
  remarks: '',
})

export default function WorkflowTracker() {
  const queryClient = useQueryClient()
  const [selectedCompany, setSelectedCompany] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editStage, setEditStage] = useState(null)
  const [form, setForm] = useState(defaultForm())
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' })

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => api('/companies'),
  })

  const { data: workflow, isLoading, error } = useQuery({
    queryKey: ['workflow', selectedCompany],
    queryFn: () => api(`/companies/${encodeURIComponent(selectedCompany)}/workflow`),
    enabled: !!selectedCompany,
  })

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const isUpdate = !!data.id
      const url = `/companies/${encodeURIComponent(selectedCompany)}/workflow${isUpdate ? `/${data.id}` : ''}`
      return isUpdate ? api(url, { method: 'PUT', body: JSON.stringify(data) }) : api(url, { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow', selectedCompany] })
      setDialogOpen(false)
      setEditStage(null)
      setForm(defaultForm())
      setToast({ open: true, message: 'Stage saved successfully', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const completeMutation = useMutation({
    mutationFn: (stage) => {
      const completedDate = new Date().toISOString().split('T')[0]
      return api(`/companies/${encodeURIComponent(selectedCompany)}/workflow/${stage.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...stage, status: 'completed', completedDate }),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow', selectedCompany] })
      setToast({ open: true, message: 'Stage marked as completed', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const handleOpenAdd = () => {
    setEditStage(null)
    setForm(defaultForm())
    setDialogOpen(true)
  }

  const handleOpenEdit = (stage) => {
    setEditStage(stage)
    setForm({
      stageName: stage.stageName || '',
      assignee: stage.assignee || '',
      dueDate: stage.dueDate ? stage.dueDate.split('T')[0] : '',
      remarks: stage.remarks || '',
    })
    setDialogOpen(true)
  }

  const handleSave = () => {
    const payload = { ...form, id: editStage?.id, status: editStage?.status || 'pending' }
    saveMutation.mutate(payload)
  }

  const sortedStages = STAGES.map((name) => {
    const found = (workflow || []).find((s) => s.stageName === name)
    return found || { stageName: name, status: 'pending', assignee: '', dueDate: '', completedDate: '', remarks: '' }
  })

  const activeIndex = sortedStages.findIndex((s) => s.status !== 'completed')
  const activeStep = activeIndex === -1 ? sortedStages.length - 1 : activeIndex

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>Workflow Tracker</Typography>

      <FormControl size="small" sx={{ minWidth: 300, mb: 3 }}>
        <InputLabel>Select Company</InputLabel>
        <Select
          value={selectedCompany}
          label="Select Company"
          onChange={(e) => setSelectedCompany(e.target.value)}
        >
          {(companies || []).map((c) => (
            <MenuItem key={c.name || c.id} value={c.name || c.companyName || c.proposedName1}>{(c.name || c.companyName || c.proposedName1)}</MenuItem>
          ))}
        </Select>
      </FormControl>

      {!selectedCompany && (
        <Typography color="text.secondary">Select a company to view its workflow.</Typography>
      )}

      {isLoading && <CircularProgress />}
      {error && <Alert severity="error">{error.message}</Alert>}

      {selectedCompany && !isLoading && !error && (
        <Box>
          <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
            <Button variant="contained" onClick={handleOpenAdd}>Add Stage</Button>
          </Box>

          <Paper sx={{ p: 3 }}>
            <Stepper activeStep={activeStep} orientation="vertical">
              {sortedStages.map((stage) => (
                <Step key={stage.stageName} completed={stage.status === 'completed'} expanded>
                  <StepLabel
                    StepIconProps={{
                      sx: {
                        color: stage.status === 'completed' ? '#22C55E'
                          : stage.status === 'active' ? '#00D5C0'
                          : '#CBD5E1',
                      },
                    }}
                    sx={{ cursor: 'pointer' }}
                    onClick={() => handleOpenEdit(stage)}
                  >
                    <Typography sx={{ fontWeight: stage.status === 'active' ? 700 : 500 }}>
                      {stage.stageName}
                    </Typography>
                  </StepLabel>
                  <StepContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2, pl: 1 }}>
                      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                        <Chip
                          label={stage.status}
                          color={statusColor(stage.status)}
                          size="small"
                        />
                        {stage.assignee && (
                          <Typography variant="body2" color="text.secondary">
                            Assignee: <strong>{stage.assignee}</strong>
                          </Typography>
                        )}
                        {stage.dueDate && (
                          <Typography variant="body2" color="text.secondary">
                            Due: <strong>{stage.dueDate}</strong>
                          </Typography>
                        )}
                        {stage.completedDate && (
                          <Typography variant="body2" color="text.secondary">
                            Completed: <strong>{stage.completedDate}</strong>
                          </Typography>
                        )}
                      </Box>
                      {stage.remarks && (
                        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          {stage.remarks}
                        </Typography>
                      )}
                      {stage.status !== 'completed' && (
                        <Box sx={{ mt: 1 }}>
                          <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            onClick={() => completeMutation.mutate(stage)}
                            disabled={completeMutation.isPending}
                          >
                            Mark Complete
                          </Button>
                        </Box>
                      )}
                    </Box>
                  </StepContent>
                </Step>
              ))}
            </Stepper>
          </Paper>
        </Box>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{editStage ? 'Update Stage' : 'Add Stage'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <FormControl size="small" fullWidth>
              <InputLabel>Stage Name</InputLabel>
              <Select
                value={form.stageName}
                label="Stage Name"
                onChange={(e) => setForm((f) => ({ ...f, stageName: e.target.value }))}
              >
                {STAGES.map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Assignee"
              size="small"
              value={form.assignee}
              onChange={(e) => setForm((f) => ({ ...f, assignee: e.target.value }))}
            />
            <TextField
              label="Due Date"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
            />
            <TextField
              label="Remarks"
              size="small"
              multiline
              rows={3}
              value={form.remarks}
              onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={!form.stageName || saveMutation.isPending}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((t) => ({ ...t, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
