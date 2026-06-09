import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Typography, Chip, Snackbar, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, FormControl, InputLabel, Select, CircularProgress,
} from '@mui/material'
import { Cancel, Refresh, Verified } from '@mui/icons-material'
import { api } from '../api/client'

const statusColors = {
  Pending: 'default',
  Verified: 'success',
  Rejected: 'error',
}

export default function Verification() {
  const queryClient = useQueryClient()
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' })
  const [statusFilter, setStatusFilter] = useState('All')
  const [companyFilter, setCompanyFilter] = useState('All')
  const [verifyDialog, setVerifyDialog] = useState(null)
  const [rejectDialog, setRejectDialog] = useState(null)
  const [verifyForm, setVerifyForm] = useState({
    verificationDate: new Date().toISOString().split('T')[0],
    verifiedBy: '',
    remarks: '',
  })
  const [rejectRemarks, setRejectRemarks] = useState('')

  const { data: verificationData = [], isLoading } = useQuery({
    queryKey: ['verification'],
    queryFn: () => api('/verification'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) =>
      api(`/verification/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification'] })
      setToast({ open: true, message: 'Verification updated', severity: 'success' })
      setVerifyDialog(null)
      setRejectDialog(null)
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const resubmitMutation = useMutation({
    mutationFn: (id) =>
      api(`/verification/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Pending', remarks: 'Resubmission requested' }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification'] })
      setToast({ open: true, message: 'Resubmission requested', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const filteredData = verificationData.filter((item) => {
    if (statusFilter !== 'All' && item.status !== statusFilter) return false
    if (companyFilter !== 'All') {
      const companyName = item.companyName || item.company?.name || ''
      if (companyName !== companyFilter) return false
    }
    return true
  })

  const handleVerify = (item) => {
    setVerifyDialog(item)
    setVerifyForm({
      verificationDate: new Date().toISOString().split('T')[0],
      verifiedBy: '',
      remarks: '',
    })
  }

  const handleReject = (item) => {
    setRejectDialog(item)
    setRejectRemarks('')
  }

  const submitVerify = () => {
    if (verifyDialog) {
      updateMutation.mutate({
        id: verifyDialog._id || verifyDialog.id,
        data: {
          status: 'Verified',
          verificationDate: verifyForm.verificationDate,
          verifiedBy: verifyForm.verifiedBy,
          remarks: verifyForm.remarks,
        },
      })
    }
  }

  const submitReject = () => {
    if (rejectDialog) {
      updateMutation.mutate({
        id: rejectDialog._id || rejectDialog.id,
        data: {
          status: 'Rejected',
          remarks: rejectRemarks,
        },
      })
    }
  }

  const companyOptions = [
    'All',
    ...new Set(
      verificationData.map((item) => item.companyName || item.company?.name || '').filter(Boolean)
    ),
  ]

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Document Verification
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Status</InputLabel>
          <Select
            value={statusFilter}
            label="Status"
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <MenuItem value="All">All</MenuItem>
            <MenuItem value="Pending">Pending</MenuItem>
            <MenuItem value="Verified">Verified</MenuItem>
            <MenuItem value="Rejected">Rejected</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Company</InputLabel>
          <Select
            value={companyFilter}
            label="Company"
            onChange={(e) => setCompanyFilter(e.target.value)}
          >
            {companyOptions.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Company</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Document Type</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Uploaded Date</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Uploaded By</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6, color: '#9ca3af' }}>
                  No documents found
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((item) => {
                const id = item._id || item.id
                const companyName = item.companyName || item.company?.name || '-'
                const uploadedBy = item.uploadedBy || item.verifiedBy || '-'
                const uploadedDate = item.uploadedDate || item.createdAt
                  ? new Date(item.uploadedDate || item.createdAt).toLocaleDateString()
                  : '-'

                return (
                  <TableRow key={id} hover>
                    <TableCell>{companyName}</TableCell>
                    <TableCell>{item.documentType}</TableCell>
                    <TableCell>{uploadedDate}</TableCell>
                    <TableCell>{uploadedBy}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={item.status}
                        color={statusColors[item.status] || 'default'}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {item.status === 'Pending' && (
                          <>
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              startIcon={<Verified />}
                              onClick={() => handleVerify(item)}
                            >
                              Verify
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              color="error"
                              startIcon={<Cancel />}
                              onClick={() => handleReject(item)}
                            >
                              Reject
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<Refresh />}
                              onClick={() => {
                                if (confirm('Request resubmission for this document?')) {
                                  resubmitMutation.mutate(id)
                                }
                              }}
                            >
                              Request Resubmission
                            </Button>
                          </>
                        )}
                        {(item.status === 'Verified' || item.status === 'Rejected') && (
                          <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
                            {item.status === 'Verified' ? 'Approved' : 'Rejected'}
                            {item.verifiedBy ? ` by ${item.verifiedBy}` : ''}
                          </Typography>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={!!verifyDialog} onClose={() => setVerifyDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Verify Document</DialogTitle>
        <DialogContent>
          <Typography variant="body2" mb={2} color="text.secondary">
            Document: {verifyDialog?.documentType} | Company: {verifyDialog?.companyName || verifyDialog?.company?.name}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Verification Date"
              type="date"
              value={verifyForm.verificationDate}
              onChange={(e) => setVerifyForm({ ...verifyForm, verificationDate: e.target.value })}
              size="small"
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
            <TextField
              label="Verified By"
              value={verifyForm.verifiedBy}
              onChange={(e) => setVerifyForm({ ...verifyForm, verifiedBy: e.target.value })}
              size="small"
              fullWidth
              required
            />
            <TextField
              label="Remarks"
              value={verifyForm.remarks}
              onChange={(e) => setVerifyForm({ ...verifyForm, remarks: e.target.value })}
              size="small"
              multiline
              rows={3}
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVerifyDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="success"
            onClick={submitVerify}
            disabled={updateMutation.isPending || !verifyForm.verifiedBy}
          >
            {updateMutation.isPending ? <CircularProgress size={20} /> : 'Approve'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!rejectDialog} onClose={() => setRejectDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Reject Document</DialogTitle>
        <DialogContent>
          <Typography variant="body2" mb={2} color="text.secondary">
            Document: {rejectDialog?.documentType} | Company: {rejectDialog?.companyName || rejectDialog?.company?.name}
          </Typography>
          <TextField
            label="Remarks"
            value={rejectRemarks}
            onChange={(e) => setRejectRemarks(e.target.value)}
            size="small"
            multiline
            rows={3}
            fullWidth
            required
            sx={{ pt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={submitReject}
            disabled={updateMutation.isPending || !rejectRemarks.trim()}
          >
            {updateMutation.isPending ? <CircularProgress size={20} /> : 'Reject'}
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
