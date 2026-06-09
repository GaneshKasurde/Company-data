import { useState, useRef, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Box, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Typography, Chip, Snackbar, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Select, FormControl, InputLabel, IconButton, CircularProgress,
} from '@mui/material'
import {
  CloudUpload, Delete, Visibility,
} from '@mui/icons-material'
import { api } from '../api/client'

const documentTypes = [
  'PAN Card', 'Aadhaar Card', 'Passport', 'Photo', 'Utility Bill',
  'Rent Agreement', 'NOC', 'Bank Statement', 'GST Certificate', 'Other',
]

const statusColors = {
  Pending: 'default',
  Uploaded: 'info',
  Verified: 'success',
  Rejected: 'error',
}

export default function KYCDocuments() {
  const queryClient = useQueryClient()
  const dropRef = useRef(null)
  const [selectedCompany, setSelectedCompany] = useState('')
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' })
  const [verifyDialog, setVerifyDialog] = useState(null)
  const [verifyStatus, setVerifyStatus] = useState('Verified')
  const [dragOver, setDragOver] = useState(false)
  const [uploadingFor, setUploadingFor] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [dropDialog, setDropDialog] = useState(null)
  const [dropDocType, setDropDocType] = useState(documentTypes[0])

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => api('/companies'),
  })

  const companyIdentifier = selectedCompany

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['documents', companyIdentifier],
    queryFn: () => api(`/companies/${encodeURIComponent(companyIdentifier)}/documents`),
    enabled: !!companyIdentifier,
  })

  const mergedDocs = documentTypes.map((type) => {
    const existing = documents.find((d) => d.documentType === type)
    return existing || { documentType: type, status: 'Pending', filePath: null, id: null }
  })

  const uploadMutation = useMutation({
    mutationFn: async ({ companyName, documentType, file, replaceId }) => {
      const formData = new FormData()
      formData.append('scope', 'kyc')
      formData.append('files', file)
      const uploadResult = await api(
        `/companies/${encodeURIComponent(companyName)}/upload`,
        { method: 'POST', body: formData }
      )
      const filePath = uploadResult.filePath || `KYC/${file.name}`

      if (replaceId) {
        return api(`/companies/${encodeURIComponent(companyName)}/documents/${replaceId}`, {
          method: 'PUT',
          body: JSON.stringify({ filePath, status: 'Uploaded' }),
        })
      }
      return api(`/companies/${encodeURIComponent(companyName)}/documents`, {
        method: 'POST',
        body: JSON.stringify({ docType: documentType, filePath, status: 'Uploaded' }),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', companyIdentifier] })
      setToast({ open: true, message: 'Document uploaded', severity: 'success' })
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
    onSettled: () => {
      setUploadingFor(null)
      setDropDialog(null)
    },
  })

  const verifyMutation = useMutation({
    mutationFn: ({ companyName, docId, status }) =>
      api(`/companies/${encodeURIComponent(companyName)}/documents/${docId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', companyIdentifier] })
      setToast({ open: true, message: 'Document status updated', severity: 'success' })
      setVerifyDialog(null)
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const deleteDocumentMutation = useMutation({
    mutationFn: async ({ companyName, doc }) => {
      if (doc.filePath) {
        await api(
          `/companies/${encodeURIComponent(companyName)}/file?path=${encodeURIComponent(doc.filePath)}`,
          { method: 'DELETE' }
        )
      }
      if (doc.id) {
        await api(`/companies/${encodeURIComponent(companyName)}/documents/${doc.id}`, { method: 'DELETE' })
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', companyIdentifier] })
      setToast({ open: true, message: 'Document deleted', severity: 'success' })
      setDeleteTarget(null)
    },
    onError: (err) => setToast({ open: true, message: err.message, severity: 'error' }),
  })

  const handleFilePick = (docType) => {
    setUploadingFor(docType)
    const input = document.createElement('input')
    input.type = 'file'
    input.onchange = (e) => {
      const file = e.target.files?.[0]
      if (file && companyIdentifier) {
        const existing = mergedDocs.find((d) => d.documentType === docType)
        uploadMutation.mutate({ companyName: companyIdentifier, documentType: docType, file, replaceId: existing?.id || null })
      }
      setUploadingFor(null)
    }
    input.click()
  }

  const handleReplace = (doc) => {
    setUploadingFor(doc.documentType)
    const input = document.createElement('input')
    input.type = 'file'
    input.onchange = (e) => {
      const file = e.target.files?.[0]
      if (file && companyIdentifier) {
        uploadMutation.mutate({ companyName: companyIdentifier, documentType: doc.documentType, file, replaceId: doc.id })
      }
      setUploadingFor(null)
    }
    input.click()
  }

  const getFileUrl = (companyName, filePath) =>
    `/api/companies/${encodeURIComponent(companyName)}/file?path=${encodeURIComponent(filePath)}`

  const handleDownload = (doc) => {
    if (doc.filePath) {
      window.open(getFileUrl(companyIdentifier, doc.filePath), '_blank')
    }
  }

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    const files = e.dataTransfer?.files
    if (files?.length > 0 && companyIdentifier) {
      setDropDialog(files[0])
    }
  }, [companyIdentifier])

  const confirmDropUpload = () => {
    if (dropDialog && companyIdentifier) {
      const existing = mergedDocs.find((d) => d.documentType === dropDocType)
      uploadMutation.mutate({ companyName: companyIdentifier, documentType: dropDocType, file: dropDialog, replaceId: existing?.id || null })
    }
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>
        KYC & Document Management
      </Typography>

      <FormControl size="small" sx={{ minWidth: 300, mb: 3 }}>
        <InputLabel>Select Company</InputLabel>
        <Select
          value={selectedCompany}
          label="Select Company"
          onChange={(e) => setSelectedCompany(e.target.value)}
        >
          {companies.map((c) => {
            const label = c.name || c.companyName || `${c.firstName || ''} ${c.lastName || ''}`.trim()
            return (
              <MenuItem key={c.name || c.companyName || c.proposedName1 || c._id || c.id} value={label}>
                {label}
              </MenuItem>
            )
          })}
        </Select>
      </FormControl>

      {!companyIdentifier ? (
        <Typography color="text.secondary">Select a company to view documents</Typography>
      ) : (
        <>
          <Box
            ref={dropRef}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            sx={{
              border: '2px dashed',
              borderColor: dragOver ? 'primary.main' : 'grey.300',
              borderRadius: 2,
              p: 4,
              mb: 3,
              textAlign: 'center',
              bgcolor: dragOver ? 'action.hover' : 'background.paper',
              transition: 'all 0.2s',
              cursor: 'pointer',
            }}
            onClick={() => {
              const input = document.createElement('input')
              input.type = 'file'
              input.onchange = (e) => {
                const file = e.target.files?.[0]
                if (file && companyIdentifier) {
                  setDropDialog(file)
                }
              }
              input.click()
            }}
          >
            <CloudUpload sx={{ fontSize: 48, color: dragOver ? 'primary.main' : 'grey.400', mb: 1 }} />
            <Typography variant="body1" color={dragOver ? 'primary.main' : 'text.secondary'}>
              {dragOver ? 'Drop file here' : 'Drag & drop files here, or click to browse'}
            </Typography>
          </Box>

          <TableContainer component={Paper} sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Document Type</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Upload</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Preview / Download</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Replace</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Delete</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                      <CircularProgress />
                    </TableCell>
                  </TableRow>
                ) : (
                  mergedDocs.map((doc) => (
                    <TableRow key={doc.documentType} hover>
                      <TableCell>{doc.documentType}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={doc.status}
                          color={statusColors[doc.status] || 'default'}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={
                            uploadingFor === doc.documentType ? (
                              <CircularProgress size={14} />
                            ) : (
                              <CloudUpload />
                            )
                          }
                          onClick={() => handleFilePick(doc.documentType)}
                          disabled={doc.status === 'Verified' || uploadingFor === doc.documentType}
                        >
                          Upload
                        </Button>
                      </TableCell>
                      <TableCell>
                        <IconButton
                          size="small"
                          color="primary"
                          disabled={!doc.filePath}
                          onClick={() => handleDownload(doc)}
                          title="Preview / Download"
                        >
                          {doc.filePath ? <Visibility /> : <Visibility color="disabled" />}
                        </IconButton>
                      </TableCell>
                      <TableCell>
                        <IconButton
                          size="small"
                          color="info"
                          disabled={!doc.filePath || doc.status === 'Verified'}
                          onClick={() => handleReplace(doc)}
                          title="Replace"
                        >
                          <CloudUpload />
                        </IconButton>
                      </TableCell>
                      <TableCell>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={!doc.filePath}
                          onClick={() => setDeleteTarget(doc)}
                          title="Delete"
                        >
                          <Delete />
                        </IconButton>
                      </TableCell>
                      <TableCell>
                        {doc.status === 'Uploaded' && (
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            onClick={() => {
                              setVerifyDialog(doc)
                              setVerifyStatus('Verified')
                            }}
                          >
                            Verify
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      <Dialog open={!!verifyDialog} onClose={() => setVerifyDialog(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Verify Document</DialogTitle>
        <DialogContent>
          <Typography variant="body2" mb={2}>
            Document: {verifyDialog?.documentType}
          </Typography>
          <FormControl size="small" fullWidth>
            <InputLabel>Status</InputLabel>
            <Select
              value={verifyStatus}
              label="Status"
              onChange={(e) => setVerifyStatus(e.target.value)}
            >
              <MenuItem value="Verified">Verified</MenuItem>
              <MenuItem value="Rejected">Rejected</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVerifyDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            color={verifyStatus === 'Verified' ? 'success' : 'error'}
            onClick={() =>
              verifyMutation.mutate({
                companyName: companyIdentifier,
                docId: verifyDialog.id,
                status: verifyStatus,
              })
            }
            disabled={verifyMutation.isPending}
          >
            {verifyMutation.isPending ? (
              <CircularProgress size={20} />
            ) : verifyStatus === 'Verified' ? (
              'Approve'
            ) : (
              'Reject'
            )}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete {deleteTarget?.documentType} document?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() =>
              deleteDocumentMutation.mutate({ companyName: companyIdentifier, doc: deleteTarget })
            }
            disabled={deleteDocumentMutation.isPending}
          >
            {deleteDocumentMutation.isPending ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!dropDialog} onClose={() => setDropDialog(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Select Document Type</DialogTitle>
        <DialogContent>
          <Typography variant="body2" mb={2}>
            File: {dropDialog?.name}
          </Typography>
          <FormControl size="small" fullWidth>
            <InputLabel>Document Type</InputLabel>
            <Select
              value={dropDocType}
              label="Document Type"
              onChange={(e) => setDropDocType(e.target.value)}
            >
              {documentTypes.map((t) => (
                <MenuItem key={t} value={t}>
                  {t}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDropDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={confirmDropUpload}
            disabled={uploadMutation.isPending}
          >
            {uploadMutation.isPending ? <CircularProgress size={20} /> : 'Upload'}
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
