import { useState, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box, Typography, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, CircularProgress, Tabs, Tab, Chip, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Paper, FormControl, InputLabel,
  Select, Stepper, Step, StepLabel, StepContent, IconButton, Snackbar, Alert,
  FormControlLabel, Checkbox, Divider, Grid,
} from '@mui/material'
import {
  ArrowBack, Edit, Delete, Add, CheckCircle, CloudUpload, Visibility, Forward, History, Description,
} from '@mui/icons-material'
import { api } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'

const COMPANY_TYPES = ['Private Limited', 'LLP', 'OPC', 'Partnership', 'Public Limited']
const GENDER_OPTIONS = ['Male', 'Female', 'Other']
const SHAREHOLDER_TYPES = ['Individual', 'Company', 'Trust', 'Others']
const WORKFLOW_STAGES = [
  'Lead Created', 'Service Request Created', 'Information Collection', 'Document Upload',
  'Document Verification', 'Invoice Generated', 'Payment Received', 'DSC Processing',
  'DIN Processing', 'Name Approval', 'Company Filing Started', 'PAN Application',
  'TAN Application', 'GST Registration', 'Certificate Issued', 'Completed',
]

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ pt: 3 }}>{children}</Box> : null
}

export default function CompanyDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { enqueueSnackbar } = useSnackbar()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState(0)
  const companyName = decodeURIComponent(id)

  const { data: company, isLoading } = useQuery({
    queryKey: ['company', companyName],
    queryFn: () => api(`/companies/${encodeURIComponent(companyName)}`),
  })

  const updateMutation = useMutation({
    mutationFn: (data) => api(`/companies/${encodeURIComponent(companyName)}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => {
      enqueueSnackbar('Company updated', { variant: 'success' })
      queryClient.invalidateQueries({ queryKey: ['company', companyName] })
      queryClient.invalidateQueries({ queryKey: ['companies'] })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const [companyForm, setCompanyForm] = useState(null)

  if (!isLoading && company && companyForm === null) {
    setCompanyForm({
      companyType: company.companyType || '', proposedName1: company.name || company.proposedName1 || '',
      proposedName2: company.proposedName2 || '', proposedName3: company.proposedName3 || '',
      businessActivity: company.businessActivity || '', authorizedCapital: company.authorizedCapital || '',
      paidupCapital: company.paidupCapital || '', registeredAddress: company.registeredAddress || '',
      city: company.city || '', state: company.state || '', country: company.country || '',
      pincode: company.pincode || '', companyEmail: company.companyEmail || '', companyMobile: company.companyMobile || '',
    })
  }

  const handleCompanyChange = (e) => setCompanyForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleCompanySave = () => {
    if (!companyForm) return
    updateMutation.mutate({ ...companyForm, name: companyForm.proposedName1 })
  }

  // ----- Directors -----
  const { data: directors = [] } = useQuery({
    queryKey: ['directors', companyName],
    queryFn: () => api(`/companies/${encodeURIComponent(companyName)}/directors`),
    enabled: tab === 1 || tab === 6,
  })

  const [dirDialog, setDirDialog] = useState(false)
  const [dirEditId, setDirEditId] = useState(null)
  const [dirDeleteId, setDirDeleteId] = useState(null)
  const [dirForm, setDirForm] = useState({ directorName: '', fatherName: '', dob: '', gender: '', nationality: '', occupation: '', mobile: '', email: '', pan: '', aadhaar: '', din: '', passportNumber: '', residentialAddress: '' })
  const [dirErrors, setDirErrors] = useState({})
  const [dirFiles, setDirFiles] = useState({ panCard: null, aadhaarCard: null, photo: null, signature: null, addressProof: null })
  const [markAsShareholder, setMarkAsShareholder] = useState(false)
  const [shareholderDetails, setShareholderDetails] = useState({ numberOfShares: '', sharePercentage: '', investmentAmount: '' })

  const dirCreateMut = useMutation({
    mutationFn: (data) => api(`/companies/${encodeURIComponent(companyName)}/directors`, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['directors', companyName] }); enqueueSnackbar('Director added', { variant: 'success' }); setDirDialog(false); setDirForm({}); setDirEditId(null) },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })
  const dirUpdateMut = useMutation({
    mutationFn: (data) => api(`/companies/${encodeURIComponent(companyName)}/directors/${dirEditId}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['directors', companyName] }); enqueueSnackbar('Director updated', { variant: 'success' }); setDirDialog(false); setDirForm({}); setDirEditId(null) },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })
  const dirDeleteMut = useMutation({
    mutationFn: () => api(`/companies/${encodeURIComponent(companyName)}/directors/${dirDeleteId}`, { method: 'DELETE' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['directors', companyName] }); enqueueSnackbar('Director deleted', { variant: 'success' }); setDirDeleteId(null) },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const openDirDialog = (d) => {
    if (d) { setDirForm(d); setDirEditId(d.id || d._id) }
    else { 
      setDirForm({ directorName: '', fatherName: '', dob: '', gender: '', nationality: '', occupation: '', mobile: '', email: '', pan: '', aadhaar: '', din: '', passportNumber: '', residentialAddress: '' })
      setDirEditId(null)
      setDirFiles({ panCard: null, aadhaarCard: null, photo: null, signature: null, addressProof: null })
      setMarkAsShareholder(false)
      setShareholderDetails({ numberOfShares: '', sharePercentage: '', investmentAmount: '' })
    }
    setDirErrors({}); setDirDialog(true)
  }

  const saveDirector = async () => {
    const errs = {}
    if (!dirForm.directorName) errs.directorName = 'Required'
    if (!dirForm.fatherName) errs.fatherName = 'Required'
    if (!dirForm.dob) errs.dob = 'Required'
    if (!dirForm.gender) errs.gender = 'Required'
    if (!dirForm.mobile) errs.mobile = 'Required'
    if (!dirForm.email) errs.email = 'Required'
    if (!dirForm.pan) errs.pan = 'Required'
    
    // Validate shareholder details if checkbox is checked
    if (markAsShareholder) {
      if (!shareholderDetails.numberOfShares) errs.numberOfShares = 'Required for shareholder'
      if (!shareholderDetails.sharePercentage) errs.sharePercentage = 'Required for shareholder'
      if (!shareholderDetails.investmentAmount) errs.investmentAmount = 'Required for shareholder'
    }
    
    setDirErrors(errs)
    if (Object.keys(errs).length) return

    try {
      // Save director
      const savedDirector = dirEditId 
        ? await dirUpdateMut.mutateAsync(dirForm)
        : await dirCreateMut.mutateAsync(dirForm)

      // Upload director documents if any files selected
      const directorId = savedDirector.id || dirEditId
      const directorName = dirForm.directorName
      
      for (const [docType, file] of Object.entries(dirFiles)) {
        if (file) {
          const fd = new FormData()
          fd.append('scope', 'person')
          fd.append('type', 'Directors')
          fd.append('person', directorName)
          fd.append('files', file)
          
          try {
            await api(`/companies/${encodeURIComponent(companyName)}/upload`, { 
              method: 'POST', 
              body: fd 
            })
          } catch (err) {
            enqueueSnackbar(`Failed to upload ${docType}: ${err.message}`, { variant: 'warning' })
          }
        }
      }

      // If "Mark as Shareholder" is checked, also create shareholder
      if (markAsShareholder) {
        const shareholderData = {
          name: dirForm.directorName,
          shareholderType: 'Individual',
          pan: dirForm.pan,
          aadhaar: dirForm.aadhaar,
          mobile: dirForm.mobile,
          email: dirForm.email,
          numberOfShares: shareholderDetails.numberOfShares,
          sharePercentage: shareholderDetails.sharePercentage,
          investmentAmount: shareholderDetails.investmentAmount,
          linkedToDirector: directorId
        }

        try {
          await api(`/companies/${encodeURIComponent(companyName)}/shareholders`, { 
            method: 'POST', 
            body: JSON.stringify(shareholderData) 
          })

          // Upload documents to shareholder folder as well
          for (const [_docType, file] of Object.entries(dirFiles)) {
            if (file) {
              const fd = new FormData()
              fd.append('scope', 'person')
              fd.append('type', 'Shareholders')
              fd.append('person', dirForm.directorName)
              fd.append('files', file)
              
              try {
                await api(`/companies/${encodeURIComponent(companyName)}/upload`, { 
                  method: 'POST', 
                  body: fd 
                })
              } catch (err) {
                console.error(`Failed to upload to shareholder: ${err.message}`)
              }
            }
          }

          queryClient.invalidateQueries({ queryKey: ['shareholders', companyName] })
          enqueueSnackbar('Director saved and added as shareholder', { variant: 'success' })
        } catch (err) {
          enqueueSnackbar(`Director saved but shareholder creation failed: ${err.message}`, { variant: 'warning' })
        }
      }

      // Reset form and close
      setDirDialog(false)
      setDirForm({})
      setDirEditId(null)
      setDirFiles({ panCard: null, aadhaarCard: null, photo: null, signature: null, addressProof: null })
      setMarkAsShareholder(false)
      setShareholderDetails({ numberOfShares: '', sharePercentage: '', investmentAmount: '' })
      
    } catch (error) {
      enqueueSnackbar(error.message, { variant: 'error' })
    }
  }

  // ----- Shareholders -----
  const { data: shareholders = [] } = useQuery({
    queryKey: ['shareholders', companyName],
    queryFn: () => api(`/companies/${encodeURIComponent(companyName)}/shareholders`),
    enabled: tab === 2,
  })

  const [shDialog, setShDialog] = useState(false)
  const [shEditId, setShEditId] = useState(null)
  const [shDeleteId, setShDeleteId] = useState(null)
  const [shForm, setShForm] = useState({ name: '', shareholderType: '', pan: '', aadhaar: '', mobile: '', email: '', numberOfShares: '', sharePercentage: '', investmentAmount: '' })
  const [shErrors, setShErrors] = useState({})
  const [shFiles, setShFiles] = useState({ panCard: null, aadhaarCard: null, photo: null, addressProof: null })

  const shCreateMut = useMutation({
    mutationFn: (data) => api(`/companies/${encodeURIComponent(companyName)}/shareholders`, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['shareholders', companyName] }); enqueueSnackbar('Shareholder added', { variant: 'success' }); setShDialog(false); setShForm({}); setShEditId(null) },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })
  const shUpdateMut = useMutation({
    mutationFn: (data) => api(`/companies/${encodeURIComponent(companyName)}/shareholders/${shEditId}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['shareholders', companyName] }); enqueueSnackbar('Shareholder updated', { variant: 'success' }); setShDialog(false); setShForm({}); setShEditId(null) },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })
  const shDeleteMut = useMutation({
    mutationFn: () => api(`/companies/${encodeURIComponent(companyName)}/shareholders/${shDeleteId}`, { method: 'DELETE' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['shareholders', companyName] }); enqueueSnackbar('Shareholder deleted', { variant: 'success' }); setShDeleteId(null) },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const openShDialog = (s) => {
    if (s) { setShForm(s); setShEditId(s.id || s._id) }
    else { 
      setShForm({ name: '', shareholderType: '', pan: '', aadhaar: '', mobile: '', email: '', numberOfShares: '', sharePercentage: '', investmentAmount: '' })
      setShEditId(null)
      setShFiles({ panCard: null, aadhaarCard: null, photo: null, addressProof: null })
    }
    setShErrors({}); setShDialog(true)
  }

  const saveShareholder = async () => {
    const errs = {}
    if (!shForm.name) errs.name = 'Required'
    if (!shForm.shareholderType) errs.shareholderType = 'Required'
    if (!shForm.mobile) errs.mobile = 'Required'
    if (!shForm.email) errs.email = 'Required'
    if (!shForm.numberOfShares) errs.numberOfShares = 'Required'
    if (!shForm.sharePercentage) errs.sharePercentage = 'Required'
    if (!shForm.investmentAmount) errs.investmentAmount = 'Required'
    setShErrors(errs)
    if (Object.keys(errs).length) return

    try {
      // Save shareholder
      shEditId 
        ? await shUpdateMut.mutateAsync(shForm)
        : await shCreateMut.mutateAsync(shForm)

      // Upload shareholder documents if any files selected
      const shareholderName = shForm.name
      
      for (const [docType, file] of Object.entries(shFiles)) {
        if (file) {
          const fd = new FormData()
          fd.append('scope', 'person')
          fd.append('type', 'Shareholders')
          fd.append('person', shareholderName)
          fd.append('files', file)
          
          try {
            await api(`/companies/${encodeURIComponent(companyName)}/upload`, { 
              method: 'POST', 
              body: fd 
            })
          } catch (err) {
            enqueueSnackbar(`Failed to upload ${docType}: ${err.message}`, { variant: 'warning' })
          }
        }
      }

      // Reset form and close
      setShDialog(false)
      setShForm({})
      setShEditId(null)
      setShFiles({ panCard: null, aadhaarCard: null, photo: null, addressProof: null })
      enqueueSnackbar('Shareholder saved successfully', { variant: 'success' })
      
    } catch (error) {
      enqueueSnackbar(error.message, { variant: 'error' })
    }
  }

  // ----- KYC Documents -----
  const DOC_TYPES = ['PAN Card', 'Aadhaar Card', 'Passport', 'Photo', 'Utility Bill', 'Rent Agreement', 'NOC', 'Bank Statement', 'GST Certificate', 'Other']
  const [uploadingFor, setUploadingFor] = useState(null)
  const [ksnack, setKSnack] = useState({ open: false, message: '', severity: 'success' })

  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: () => api('/config'),
  })
  const kycFolderPath = config ? `${config.dataDir}\\${companyName}\\KYC` : ''

  const { data: documents = [] } = useQuery({
    queryKey: ['documents', companyName],
    queryFn: () => api(`/companies/${encodeURIComponent(companyName)}/documents`),
    enabled: tab === 3,
  })

  const mergedDocs = DOC_TYPES.map((type) => {
    const existing = documents.find((d) => (d.docType || d.documentType) === type)
    return existing || { documentType: type, status: 'Pending', filePath: null, id: null }
  })

  const uploadMut = useMutation({
    mutationFn: async ({ documentType, file, replaceId }) => {
      const fd = new FormData()
      fd.append('scope', 'kyc')
      fd.append('files', file)
      const result = await api(`/companies/${encodeURIComponent(companyName)}/upload`, { method: 'POST', body: fd })
      const filePath = result.filePath || `KYC/${file.name}`
      if (replaceId) {
        return api(`/companies/${encodeURIComponent(companyName)}/documents/${replaceId}`, { method: 'PUT', body: JSON.stringify({ filePath, status: 'Uploaded' }) })
      }
      return api(`/companies/${encodeURIComponent(companyName)}/documents`, { method: 'POST', body: JSON.stringify({ docType: documentType, filePath, status: 'Uploaded' }) })
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['documents', companyName] }); setKSnack({ open: true, message: 'Document uploaded', severity: 'success' }); setUploadingFor(null) },
    onError: (err) => { setKSnack({ open: true, message: err.message, severity: 'error' }); setUploadingFor(null) },
  })

  const verifyDocMut = useMutation({
    mutationFn: ({ docId, status }) => api(`/companies/${encodeURIComponent(companyName)}/documents/${docId}`, { method: 'PUT', body: JSON.stringify({ status }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['documents', companyName] }); setKSnack({ open: true, message: 'Document updated', severity: 'success' }) },
    onError: (err) => setKSnack({ open: true, message: err.message, severity: 'error' }),
  })

  const handleUpload = useCallback((docType, existingId) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.onchange = (e) => {
      const file = e.target.files?.[0]
      if (file) { setUploadingFor(docType); uploadMut.mutate({ documentType: docType, file, replaceId: existingId }) }
    }
    input.click()
  }, [uploadMut])

  // ----- Verification -----
  const { data: verificationData = [] } = useQuery({
    queryKey: ['verification', companyName],
    queryFn: () => api('/verification'),
    enabled: tab === 4,
  })

  const companyVerifications = (company?.verifications || verificationData.filter(v => v.companyName === companyName))

  const verUpdateMut = useMutation({
    mutationFn: ({ id, data }) => api(`/verification/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: (response) => { 
      queryClient.invalidateQueries({ queryKey: ['verification', companyName] })
      queryClient.invalidateQueries({ queryKey: ['company', companyName] })
      
      // Show special notification if client was auto-created
      if (response.clientCreated) {
        enqueueSnackbar(`🎉 All documents verified! Client "${response.clientName}" created successfully!`, { 
          variant: 'success',
          autoHideDuration: 6000
        })
      } else {
        enqueueSnackbar('Verification updated successfully', { variant: 'success' })
      }
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  const handleVerify = (verification) => {
    verUpdateMut.mutate({ id: verification.id, data: { status: 'verified', verifiedAt: new Date().toISOString() } })
  }

  const handleReject = (verification, remarks) => {
    verUpdateMut.mutate({ id: verification.id, data: { status: 'rejected', remarks: remarks || 'Document rejected' } })
  }

  // Create missing verifications mutation
  const createVerificationsMut = useMutation({
    mutationFn: () => api(`/companies/${encodeURIComponent(companyName)}/create-verifications`, { method: 'POST' }),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['company', companyName] })
      queryClient.invalidateQueries({ queryKey: ['verification', companyName] })
      enqueueSnackbar(`✓ Created ${response.created} verification record(s)`, { variant: 'success' })
    },
    onError: (err) => enqueueSnackbar(err.message, { variant: 'error' }),
  })

  // ----- Workflow -----
  const { data: workflow = [], isLoading: wfLoading, error: wfError } = useQuery({
    queryKey: ['workflow', companyName],
    queryFn: () => api(`/companies/${encodeURIComponent(companyName)}/workflow`),
    enabled: tab === 5,
  })

  const [wfDialog, setWfDialog] = useState(false)
  const [wfEdit, setWfEdit] = useState(null)
  const [wfForm, setWfForm] = useState({ stageName: '', assignee: '', dueDate: '', remarks: '' })
  const [wfToast, setWfToast] = useState({ open: false, message: '', severity: 'success' })
  const [forwardDialog, setForwardDialog] = useState(false)

  const forwardMutation = useMutation({
    mutationFn: () => api(`/companies/${encodeURIComponent(companyName)}/forward`, { method: 'POST' }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['companies'] })
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['company', companyName] })
      enqueueSnackbar(data.message || 'Forwarded to client', { variant: 'success' })
      setForwardDialog(false)
      if (data.clientId) {
        setTimeout(() => navigate(`/clients/${data.clientId}`), 600)
      }
    },
    onError: (err) => enqueueSnackbar(err.message || 'Forward failed', { variant: 'error' }),
  })

  const wfSaveMut = useMutation({
    mutationFn: (data) => {
      if (data.id) return api(`/companies/${encodeURIComponent(companyName)}/workflow/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
      return api(`/companies/${encodeURIComponent(companyName)}/workflow`, { method: 'POST', body: JSON.stringify(data) })
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['workflow', companyName] }); setWfDialog(false); setWfEdit(null); setWfForm({}); setWfToast({ open: true, message: 'Stage saved', severity: 'success' }) },
    onError: (err) => setWfToast({ open: true, message: err.message, severity: 'error' }),
  })

  const wfCompleteMut = useMutation({
    mutationFn: (stage) => api(`/companies/${encodeURIComponent(companyName)}/workflow/${stage.id}`, { method: 'PUT', body: JSON.stringify({ ...stage, status: 'completed', completedDate: new Date().toISOString().split('T')[0] }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['workflow', companyName] }); setWfToast({ open: true, message: 'Stage completed', severity: 'success' }) },
    onError: (err) => setWfToast({ open: true, message: err.message, severity: 'error' }),
  })

  // ========== FORM GENERATION ==========
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [formDirectorId, setFormDirectorId] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [generatedContent, setGeneratedContent] = useState('')
  const [formTemplates, setFormTemplates] = useState([])
  const previewRef = useRef(null)

  useQuery({
    queryKey: ['form-templates', companyName],
    queryFn: async () => {
      const t = await api('/forms')
      const mapped = (t || []).map((tmpl) => ({ ...tmpl, label: tmpl.label || tmpl.name, icon: <Description /> }))
      setFormTemplates(mapped)
      return mapped
    },
    enabled: tab === 6,
  })

  const generateFormMutation = useMutation({
    mutationFn: (body) => api('/forms/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    onSuccess: (data) => {
      setGeneratedContent(data.html || data.content || JSON.stringify(data))
      setPreviewOpen(true)
      enqueueSnackbar('Form generated successfully', { variant: 'success' })
    },
    onError: (err) => enqueueSnackbar(err.message || 'Failed to generate form', { variant: 'error' }),
  })

  const handleGenerateForm = () => {
    if (!selectedTemplate) {
      enqueueSnackbar('Please select a template', { variant: 'warning' })
      return
    }
    if (selectedTemplate.type === 'director' && !formDirectorId) {
      enqueueSnackbar('Please select a director', { variant: 'warning' })
      return
    }
    const selectedDirector = formDirectorId
      ? (directors || []).find((d) => (d.id || d._id || d.directorName) === formDirectorId)
      : null
    generateFormMutation.mutate({
      formType: selectedTemplate.id,
      companyId: companyName,
      directorId: selectedDirector ? (selectedDirector.directorName || selectedDirector.name) : undefined,
    })
  }

  const extractInnerContent = (fullHtml) => {
    const style = fullHtml.match(/<style[^>]*>[\s\S]*?<\/style>/i)
    const body = fullHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i)
    return (style ? style[0] : '') + (body ? body[1] : fullHtml)
  }

  const handleDownload = () => {
    const edited = previewRef.current ? previewRef.current.innerHTML : extractInnerContent(generatedContent)
    const styleMatch = generatedContent.match(/<style[^>]*>[\s\S]*?<\/style>/i)
    const styles = styleMatch ? styleMatch[0] : ''
    const fullHtml = `<!doctype html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head><meta charset="utf-8"><title>${selectedTemplate?.label || 'form'}</title>${styles}</head>
<body>${edited}</body></html>`
    const blob = new Blob([fullHtml], { type: 'application/msword;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${selectedTemplate?.label || 'form'}.doc`
    a.click()
    URL.revokeObjectURL(url)
  }

  const sortedStages = WORKFLOW_STAGES.map((name) => {
    const found = (workflow || []).find((s) => s.stageName === name)
    return found || { stageName: name, status: 'pending', assignee: '', dueDate: '', completedDate: '', remarks: '' }
  })
  const activeIndex = sortedStages.findIndex((s) => s.status !== 'completed')
  const activeStep = activeIndex === -1 ? sortedStages.length - 1 : activeIndex

  const wfStatusColor = (status) => {
    if (status === 'completed') return 'success'
    if (status === 'active') return 'info'
    return 'default'
  }

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/companies')}>Back</Button>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>{companyName}</Typography>
        {company?.companyType && <Chip label={company.companyType} size="small" color="primary" variant="outlined" />}
        
        {/* Status Badge */}
        {company?.status === 'converted_to_client' ? (
          <Chip 
            label="✓ Converted to Client" 
            size="small" 
            sx={{ 
              bgcolor: '#22C55E', 
              color: '#fff', 
              fontWeight: 600,
              '& .MuiChip-label': { px: 2 }
            }} 
          />
        ) : company?.verificationStatus?.allVerified ? (
          <Chip 
            label="All Verified" 
            size="small" 
            sx={{ 
              bgcolor: '#00D5C0', 
              color: '#fff', 
              fontWeight: 600 
            }} 
          />
        ) : company?.verificationStatus?.total > 0 ? (
          <Chip 
            label={`Under Verification (${company.verificationStatus.verified}/${company.verificationStatus.total})`}
            size="small" 
            sx={{ 
              bgcolor: '#3B82F6', 
              color: '#fff', 
              fontWeight: 600 
            }} 
          />
        ) : (
          <Chip 
            label="Active" 
            size="small" 
            sx={{ 
              bgcolor: '#F59E0B', 
              color: '#fff', 
              fontWeight: 600 
            }} 
          />
        )}

        {company?.revertedFromClientAt && company?.status !== 'converted_to_client' && (
          <>
            <Chip
              label="Reverted"
              size="small"
              icon={<History sx={{ fontSize: 14 }} />}
              sx={{ height: 24, bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 600 }}
            />
            <Button
              variant="contained"
              color="success"
              size="small"
              startIcon={<Forward sx={{ fontSize: 16 }} />}
              onClick={() => setForwardDialog(true)}
              disabled={forwardMutation.isPending}
              sx={{ textTransform: 'none' }}
            >
              {forwardMutation.isPending ? 'Forwarding...' : 'Forward to Client'}
            </Button>
          </>
        )}
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} TabIndicatorProps={{ sx: { backgroundColor: '#00D5C0' } }}>
          <Tab label="Company Info" />
          <Tab label="Directors" />
          <Tab label="Shareholders" />
          <Tab label="KYC Documents" />
          <Tab label="Verification" />
          <Tab label="Workflow" />
          <Tab label="Form Generation" />
        </Tabs>
      </Box>

      {/* Tab 0: Company Info */}
      <TabPanel value={tab} index={0}>
        <Paper sx={{ p: 3, maxWidth: 800 }}>
          {companyForm && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField select label="Company Type" name="companyType" value={companyForm.companyType} onChange={handleCompanyChange}>
                {COMPANY_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
              <TextField label="Proposed Name 1" name="proposedName1" value={companyForm.proposedName1} onChange={handleCompanyChange} />
              <TextField label="Proposed Name 2" name="proposedName2" value={companyForm.proposedName2} onChange={handleCompanyChange} />
              <TextField label="Proposed Name 3" name="proposedName3" value={companyForm.proposedName3} onChange={handleCompanyChange} />
              <TextField label="Business Activity" name="businessActivity" value={companyForm.businessActivity} onChange={handleCompanyChange} multiline rows={3} sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }} />
              <TextField label="Authorized Capital" name="authorizedCapital" type="number" value={companyForm.authorizedCapital} onChange={handleCompanyChange} />
              <TextField label="Paid-up Capital" name="paidupCapital" type="number" value={companyForm.paidupCapital} onChange={handleCompanyChange} />
              <TextField label="Registered Address" name="registeredAddress" value={companyForm.registeredAddress} onChange={handleCompanyChange} multiline rows={2} sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }} />
              <TextField label="City" name="city" value={companyForm.city} onChange={handleCompanyChange} />
              <TextField label="State" name="state" value={companyForm.state} onChange={handleCompanyChange} />
              <TextField label="Country" name="country" value={companyForm.country} onChange={handleCompanyChange} />
              <TextField label="Pincode" name="pincode" value={companyForm.pincode} onChange={handleCompanyChange} />
              <TextField label="Company Email" name="companyEmail" value={companyForm.companyEmail} onChange={handleCompanyChange} />
              <TextField label="Company Mobile" name="companyMobile" value={companyForm.companyMobile} onChange={handleCompanyChange} />
            </Box>
          )}
          <Box sx={{ mt: 3 }}>
            <Button variant="contained" onClick={handleCompanySave} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </Box>
        </Paper>
      </TabPanel>

      {/* Tab 1: Directors */}
      <TabPanel value={tab} index={1}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<Add />} onClick={() => openDirDialog(null)}>Add Director</Button>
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
                {directors.length === 0 ? (
                  <TableRow><TableCell colSpan={9} align="center" sx={{ color: '#9ca3af', py: 4 }}>No directors found</TableCell></TableRow>
                ) : directors.map((d) => (
                  <TableRow key={d.id || d._id} hover>
                    <TableCell>{d.directorName}</TableCell>
                    <TableCell>{d.fatherName}</TableCell>
                    <TableCell>{d.dob ? new Date(d.dob).toLocaleDateString() : '-'}</TableCell>
                    <TableCell>{d.gender}</TableCell>
                    <TableCell>{d.din || '-'}</TableCell>
                    <TableCell>{d.pan}</TableCell>
                    <TableCell>{d.mobile}</TableCell>
                    <TableCell>{d.email}</TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={() => openDirDialog(d)}><Edit /></IconButton>
                      <IconButton size="small" color="error" onClick={() => setDirDeleteId(d.id || d._id)}><Delete /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Dialog open={dirDialog} onClose={() => setDirDialog(false)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>{dirEditId ? 'Edit Director' : 'Add Director'}</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
              <TextField label="Director Name" name="directorName" value={dirForm.directorName || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} error={!!dirErrors.directorName} helperText={dirErrors.directorName} />
              <TextField label="Father Name" name="fatherName" value={dirForm.fatherName || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} error={!!dirErrors.fatherName} helperText={dirErrors.fatherName} />
              <TextField label="Date of Birth" name="dob" type="date" value={dirForm.dob ? dirForm.dob.substring(0, 10) : ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} InputLabelProps={{ shrink: true }} error={!!dirErrors.dob} helperText={dirErrors.dob} />
              <TextField select label="Gender" name="gender" value={dirForm.gender || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} error={!!dirErrors.gender} helperText={dirErrors.gender}>
                {GENDER_OPTIONS.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
              </TextField>
              <TextField label="Nationality" name="nationality" value={dirForm.nationality || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} />
              <TextField label="Occupation" name="occupation" value={dirForm.occupation || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} />
              <TextField label="Mobile" name="mobile" value={dirForm.mobile || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} error={!!dirErrors.mobile} helperText={dirErrors.mobile} />
              <TextField label="Email" name="email" value={dirForm.email || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} error={!!dirErrors.email} helperText={dirErrors.email} />
              <TextField label="PAN" name="pan" value={dirForm.pan || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} error={!!dirErrors.pan} helperText={dirErrors.pan} />
              <TextField label="Aadhaar" name="aadhaar" value={dirForm.aadhaar || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} />
              <TextField label="DIN" name="din" value={dirForm.din || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} />
              <TextField label="Passport Number" name="passportNumber" value={dirForm.passportNumber || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} />
              <TextField label="Residential Address" name="residentialAddress" value={dirForm.residentialAddress || ''} onChange={(e) => setDirForm({ ...dirForm, [e.target.name]: e.target.value })} multiline rows={2} sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }} />
            </Box>

            <Divider sx={{ my: 3 }} />

            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Upload Documents</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {dirFiles.panCard ? dirFiles.panCard.name : 'Upload PAN Card'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setDirFiles({ ...dirFiles, panCard: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {dirFiles.aadhaarCard ? dirFiles.aadhaarCard.name : 'Upload Aadhaar Card'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setDirFiles({ ...dirFiles, aadhaarCard: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {dirFiles.photo ? dirFiles.photo.name : 'Upload Photo'}
                  <input type="file" hidden accept=".jpg,.jpeg,.png" onChange={(e) => setDirFiles({ ...dirFiles, photo: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {dirFiles.signature ? dirFiles.signature.name : 'Upload Signature'}
                  <input type="file" hidden accept=".jpg,.jpeg,.png" onChange={(e) => setDirFiles({ ...dirFiles, signature: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {dirFiles.addressProof ? dirFiles.addressProof.name : 'Upload Address Proof'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setDirFiles({ ...dirFiles, addressProof: e.target.files[0] })} />
                </Button>
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <FormControlLabel
              control={
                <Checkbox 
                  checked={markAsShareholder} 
                  onChange={(e) => setMarkAsShareholder(e.target.checked)}
                  sx={{ color: '#00D5C0', '&.Mui-checked': { color: '#00D5C0' } }}
                />
              }
              label={<Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B' }}>Mark as Shareholder</Typography>}
            />

            {markAsShareholder && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 2, mt: 2, p: 2, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                <TextField 
                  label="Number of Shares" 
                  type="number"
                  value={shareholderDetails.numberOfShares} 
                  onChange={(e) => setShareholderDetails({ ...shareholderDetails, numberOfShares: e.target.value })}
                  error={!!dirErrors.numberOfShares}
                  helperText={dirErrors.numberOfShares}
                />
                <TextField 
                  label="Share Percentage (%)" 
                  type="number"
                  value={shareholderDetails.sharePercentage} 
                  onChange={(e) => setShareholderDetails({ ...shareholderDetails, sharePercentage: e.target.value })}
                  error={!!dirErrors.sharePercentage}
                  helperText={dirErrors.sharePercentage}
                />
                <TextField 
                  label="Investment Amount" 
                  type="number"
                  value={shareholderDetails.investmentAmount} 
                  onChange={(e) => setShareholderDetails({ ...shareholderDetails, investmentAmount: e.target.value })}
                  error={!!dirErrors.investmentAmount}
                  helperText={dirErrors.investmentAmount}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDirDialog(false)}>Cancel</Button>
            <Button variant="contained" onClick={saveDirector} disabled={dirCreateMut.isPending || dirUpdateMut.isPending}
              sx={{ bgcolor: '#00D5C0', '&:hover': { bgcolor: '#00B8A8' } }}>
              {dirCreateMut.isPending || dirUpdateMut.isPending ? 'Saving...' : 'Save Director'}
            </Button>
          </DialogActions>
        </Dialog>
        <ConfirmDialog open={!!dirDeleteId} title="Delete Director" message="Are you sure?" onConfirm={() => dirDeleteMut.mutate()} onCancel={() => setDirDeleteId(null)} />
      </TabPanel>

      {/* Tab 2: Shareholders */}
      <TabPanel value={tab} index={2}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<Add />} onClick={() => openShDialog(null)}>Add Shareholder</Button>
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
                {shareholders.length === 0 ? (
                  <TableRow><TableCell colSpan={9} align="center" sx={{ color: '#9ca3af', py: 4 }}>No shareholders found</TableCell></TableRow>
                ) : shareholders.map((s) => (
                  <TableRow key={s.id || s._id} hover>
                    <TableCell>{s.name}</TableCell>
                    <TableCell>{s.shareholderType}</TableCell>
                    <TableCell>{s.pan || '-'}</TableCell>
                    <TableCell>{s.mobile}</TableCell>
                    <TableCell>{s.email}</TableCell>
                    <TableCell>{s.numberOfShares}</TableCell>
                    <TableCell>{s.sharePercentage}</TableCell>
                    <TableCell>{s.investmentAmount}</TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={() => openShDialog(s)}><Edit /></IconButton>
                      <IconButton size="small" color="error" onClick={() => setShDeleteId(s.id || s._id)}><Delete /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Dialog open={shDialog} onClose={() => setShDialog(false)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>{shEditId ? 'Edit Shareholder' : 'Add Shareholder'}</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1 }}>
              <TextField label="Name" name="name" value={shForm.name || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.name} helperText={shErrors.name} />
              <TextField select label="Shareholder Type" name="shareholderType" value={shForm.shareholderType || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.shareholderType} helperText={shErrors.shareholderType}>
                {SHAREHOLDER_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
              <TextField label="PAN" name="pan" value={shForm.pan || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} />
              <TextField label="Aadhaar" name="aadhaar" value={shForm.aadhaar || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} />
              <TextField label="Mobile" name="mobile" value={shForm.mobile || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.mobile} helperText={shErrors.mobile} />
              <TextField label="Email" name="email" value={shForm.email || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.email} helperText={shErrors.email} />
              <TextField label="Number of Shares" name="numberOfShares" type="number" value={shForm.numberOfShares || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.numberOfShares} helperText={shErrors.numberOfShares} />
              <TextField label="Share Percentage" name="sharePercentage" type="number" value={shForm.sharePercentage || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.sharePercentage} helperText={shErrors.sharePercentage} />
              <TextField label="Investment Amount" name="investmentAmount" type="number" value={shForm.investmentAmount || ''} onChange={(e) => setShForm({ ...shForm, [e.target.name]: e.target.value })} error={!!shErrors.investmentAmount} helperText={shErrors.investmentAmount} />
            </Box>

            <Divider sx={{ my: 3 }} />

            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Upload Documents</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {shFiles.panCard ? shFiles.panCard.name : 'Upload PAN Card'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setShFiles({ ...shFiles, panCard: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {shFiles.aadhaarCard ? shFiles.aadhaarCard.name : 'Upload Aadhaar Card'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setShFiles({ ...shFiles, aadhaarCard: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {shFiles.photo ? shFiles.photo.name : 'Upload Photo'}
                  <input type="file" hidden accept=".jpg,.jpeg,.png" onChange={(e) => setShFiles({ ...shFiles, photo: e.target.files[0] })} />
                </Button>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Button variant="outlined" component="label" fullWidth startIcon={<CloudUpload />} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  {shFiles.addressProof ? shFiles.addressProof.name : 'Upload Address Proof'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setShFiles({ ...shFiles, addressProof: e.target.files[0] })} />
                </Button>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShDialog(false)}>Cancel</Button>
            <Button variant="contained" onClick={saveShareholder} disabled={shCreateMut.isPending || shUpdateMut.isPending}
              sx={{ bgcolor: '#5B5BF7', '&:hover': { bgcolor: '#4A4AD6' } }}>
              {shCreateMut.isPending || shUpdateMut.isPending ? 'Saving...' : 'Save Shareholder'}
            </Button>
          </DialogActions>
        </Dialog>
        <ConfirmDialog open={!!shDeleteId} title="Delete Shareholder" message="Are you sure?" onConfirm={() => shDeleteMut.mutate()} onCancel={() => setShDeleteId(null)} />
      </TabPanel>

      {/* Tab 3: KYC Documents */}
      <TabPanel value={tab} index={3}>
        {kycFolderPath && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, p: 2, bgcolor: '#F8FAFC', borderRadius: 2, border: '1px solid #E2E8F0' }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
              {kycFolderPath}
            </Typography>
            <Button size="small" variant="outlined" component="a" href={`file:///${kycFolderPath.replace(/\\/g, '/')}`} target="_blank">
              Open Folder
            </Button>
          </Box>
        )}
        <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Document Type</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {mergedDocs.map((doc) => (
                  <TableRow key={doc.documentType || doc.docType} hover>
                    <TableCell>{doc.documentType || doc.docType}</TableCell>
                    <TableCell>
                      <Chip label={doc.status} size="small" color={
                        doc.status === 'Verified' ? 'success' : doc.status === 'Uploaded' ? 'info' : doc.status === 'Rejected' ? 'error' : 'default'
                      } />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button size="small" variant="outlined" startIcon={<CloudUpload />}
                          onClick={() => handleUpload(doc.documentType || doc.docType, doc.id)}
                          disabled={uploadingFor === (doc.documentType || doc.docType)}>
                          {uploadingFor === (doc.documentType || doc.docType) ? <CircularProgress size={16} /> : 'Upload'}
                        </Button>
                        {doc.filePath && (
                          <Button size="small" variant="outlined" startIcon={<Visibility />}
                            component="a"
                            href={`/api/companies/${encodeURIComponent(companyName)}/file?path=${encodeURIComponent(doc.filePath)}`}
                            target="_blank">
                            View
                          </Button>
                        )}
                        {(doc.status === 'Uploaded' || doc.status === 'Verified') && (
                          <Button size="small" color="success" startIcon={<CheckCircle />}
                            onClick={() => verifyDocMut.mutate({ docId: doc.id, status: 'Verified' })}>
                            Verify
                          </Button>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
        <Snackbar open={ksnack.open} autoHideDuration={3000} onClose={() => setKSnack({ ...ksnack, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
          <Alert severity={ksnack.severity} variant="filled">{ksnack.message}</Alert>
        </Snackbar>
      </TabPanel>

      {/* Tab 4: Verification */}
      <TabPanel value={tab} index={4}>
        {/* Show button to create verifications if KYC docs exist but no verifications */}
        {companyVerifications.length === 0 && company?.documents?.length > 0 && (
          <Box sx={{ mb: 3, p: 3, bgcolor: '#FEF3C7', borderRadius: 3, border: '1px solid #F59E0B' }}>
            <Typography variant="body1" sx={{ mb: 2, color: '#92400E', fontWeight: 600 }}>
              ⚠️ KYC documents found but no verification records exist.
            </Typography>
            <Typography variant="body2" sx={{ mb: 2, color: '#78350F' }}>
              You have {company.documents.length} KYC document(s) uploaded, but verification records haven't been created yet.
              Click the button below to create them automatically.
            </Typography>
            <Button 
              variant="contained" 
              onClick={() => createVerificationsMut.mutate()}
              disabled={createVerificationsMut.isPending}
              sx={{ 
                bgcolor: '#F59E0B', 
                '&:hover': { bgcolor: '#D97706' },
                textTransform: 'none'
              }}
            >
              {createVerificationsMut.isPending ? 'Creating...' : 'Create Verification Records'}
            </Button>
          </Box>
        )}

        {/* Verification Status Summary */}
        {company?.verificationStatus && (
          <Box sx={{ mb: 3, p: 3, bgcolor: company.status === 'converted_to_client' ? '#ECFDF5' : '#F0F9FF', borderRadius: 3, border: '1px solid', borderColor: company.status === 'converted_to_client' ? '#10B981' : '#3B82F6' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B' }}>
                Verification Status
              </Typography>
              {company.status === 'converted_to_client' && (
                <Chip 
                  icon={<CheckCircle />}
                  label="✓ Client Created Successfully" 
                  sx={{ 
                    bgcolor: '#22C55E', 
                    color: '#fff', 
                    fontWeight: 600,
                    '& .MuiChip-icon': { color: '#fff' }
                  }} 
                />
              )}
            </Box>
            <Box sx={{ display: 'flex', gap: 3 }}>
              <Box>
                <Typography variant="body2" sx={{ color: '#64748B' }}>Total Documents</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#1E293B' }}>{company.verificationStatus.total}</Typography>
              </Box>
              <Box>
                <Typography variant="body2" sx={{ color: '#64748B' }}>Verified</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#22C55E' }}>{company.verificationStatus.verified}</Typography>
              </Box>
              <Box>
                <Typography variant="body2" sx={{ color: '#64748B' }}>Pending</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#F59E0B' }}>{company.verificationStatus.pending}</Typography>
              </Box>
              <Box>
                <Typography variant="body2" sx={{ color: '#64748B' }}>Rejected</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#EF4444' }}>{company.verificationStatus.rejected}</Typography>
              </Box>
            </Box>
            {company.verificationStatus.allVerified && company.status !== 'converted_to_client' && (
              <Alert severity="info" sx={{ mt: 2 }}>
                All documents are verified! Client will be created automatically.
              </Alert>
            )}
            {company.status === 'converted_to_client' && company.convertedClientId && (
              <Alert severity="success" sx={{ mt: 2 }} action={
                <Button size="small" onClick={() => navigate(`/clients/${company.convertedClientId}`)}>
                  View Client
                </Button>
              }>
                This company has been successfully converted to a client.
              </Alert>
            )}
          </Box>
        )}

        <Paper sx={{ borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Document Type</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Verifier</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Verified Date</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Remarks</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {companyVerifications.length === 0 ? (
                  <TableRow><TableCell colSpan={6} align="center" sx={{ color: '#9ca3af', py: 4 }}>
                    No verification records. Upload KYC documents to start verification.
                  </TableCell></TableRow>
                ) : companyVerifications.map((v) => (
                  <TableRow key={v.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{v.docType || 'Unknown Document'}</Typography>
                      <Typography variant="caption" sx={{ color: '#64748B' }}>ID: {v.documentId?.substring(0, 8)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={v.status || 'pending'} 
                        size="small" 
                        sx={{
                          bgcolor: v.status === 'verified' ? '#22C55E' : v.status === 'rejected' ? '#EF4444' : '#F59E0B',
                          color: '#fff',
                          fontWeight: 600,
                          textTransform: 'capitalize'
                        }}
                      />
                    </TableCell>
                    <TableCell>{v.verifier || '-'}</TableCell>
                    <TableCell>{v.verifiedAt ? new Date(v.verifiedAt).toLocaleDateString() : '-'}</TableCell>
                    <TableCell>{v.remarks || '-'}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        {v.status !== 'verified' && (
                          <Button 
                            size="small" 
                            variant="contained" 
                            startIcon={<CheckCircle />}
                            onClick={() => handleVerify(v)}
                            disabled={verUpdateMut.isPending}
                            sx={{ 
                              bgcolor: '#22C55E', 
                              '&:hover': { bgcolor: '#16A34A' },
                              textTransform: 'none'
                            }}
                          >
                            Verify
                          </Button>
                        )}
                        {v.status !== 'rejected' && v.status !== 'verified' && (
                          <Button 
                            size="small" 
                            variant="outlined" 
                            color="error"
                            onClick={() => handleReject(v, 'Rejected by verifier')}
                            disabled={verUpdateMut.isPending}
                            sx={{ textTransform: 'none' }}
                          >
                            Reject
                          </Button>
                        )}
                        {v.status === 'verified' && (
                          <Chip icon={<CheckCircle />} label="Verified" size="small" color="success" />
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </TabPanel>

      {/* Tab 5: Workflow */}
      <TabPanel value={tab} index={5}>
        {wfLoading && <CircularProgress />}
        {wfError && <Alert severity="error">{wfError.message}</Alert>}
        {!wfLoading && !wfError && (
          <Box>
            <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
              <Button variant="contained" startIcon={<Add />} onClick={() => { setWfEdit(null); setWfForm({ stageName: '', assignee: '', dueDate: '', remarks: '' }); setWfDialog(true) }}>Add Stage</Button>
            </Box>
            <Paper sx={{ p: 3 }}>
              <Stepper activeStep={activeStep} orientation="vertical">
                {sortedStages.map((stage) => (
                  <Step key={stage.stageName} completed={stage.status === 'completed'} expanded>
                    <StepLabel
                      StepIconProps={{ sx: { color: stage.status === 'completed' ? '#22C55E' : stage.status === 'active' ? '#00D5C0' : '#CBD5E1' } }}
                      sx={{ cursor: 'pointer' }}
                      onClick={() => { setWfEdit(stage); setWfForm({ stageName: stage.stageName || '', assignee: stage.assignee || '', dueDate: stage.dueDate ? stage.dueDate.split('T')[0] : '', remarks: stage.remarks || '' }); setWfDialog(true) }}
                    >
                      <Typography sx={{ fontWeight: stage.status === 'active' ? 700 : 500 }}>{stage.stageName}</Typography>
                    </StepLabel>
                    <StepContent>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2, pl: 1 }}>
                        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                          <Chip label={stage.status} color={wfStatusColor(stage.status)} size="small" />
                          {stage.assignee && <Typography variant="body2" color="text.secondary">Assignee: <strong>{stage.assignee}</strong></Typography>}
                          {stage.dueDate && <Typography variant="body2" color="text.secondary">Due: <strong>{stage.dueDate}</strong></Typography>}
                          {stage.completedDate && <Typography variant="body2" color="text.secondary">Completed: <strong>{stage.completedDate}</strong></Typography>}
                        </Box>
                        {stage.remarks && <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>{stage.remarks}</Typography>}
                        {stage.status !== 'completed' && (
                          <Box sx={{ mt: 1 }}>
                            <Button size="small" variant="outlined" color="success" onClick={() => wfCompleteMut.mutate(stage)} disabled={wfCompleteMut.isPending}>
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

        <Dialog open={wfDialog} onClose={() => setWfDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>{wfEdit ? 'Update Stage' : 'Add Stage'}</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Stage Name</InputLabel>
                <Select value={wfForm.stageName} label="Stage Name" onChange={(e) => setWfForm((f) => ({ ...f, stageName: e.target.value }))}>
                  {WORKFLOW_STAGES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="Assignee" size="small" value={wfForm.assignee} onChange={(e) => setWfForm((f) => ({ ...f, assignee: e.target.value }))} />
              <TextField label="Due Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={wfForm.dueDate} onChange={(e) => setWfForm((f) => ({ ...f, dueDate: e.target.value }))} />
              <TextField label="Remarks" size="small" multiline rows={3} value={wfForm.remarks} onChange={(e) => setWfForm((f) => ({ ...f, remarks: e.target.value }))} />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setWfDialog(false)}>Cancel</Button>
            <Button variant="contained" onClick={() => wfSaveMut.mutate({ ...wfForm, id: wfEdit?.id, status: wfEdit?.status || 'pending' })} disabled={!wfForm.stageName || wfSaveMut.isPending}>
              {wfSaveMut.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogActions>
        </Dialog>
        <Snackbar open={wfToast.open} autoHideDuration={3000} onClose={() => setWfToast({ ...wfToast, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
          <Alert severity={wfToast.severity} variant="filled">{wfToast.message}</Alert>
        </Snackbar>
      </TabPanel>

      <TabPanel value={tab} index={6}>
        <Box sx={{ display: 'flex', gap: 3, height: 'calc(100vh - 300px)' }}>
          <Box sx={{ width: 300, flexShrink: 0, overflow: 'auto' }}>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: '#1E293B' }}>
              Form Templates
            </Typography>
            <Grid container spacing={1.5}>
              {formTemplates.length === 0 ? (
                <Grid size={12}>
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                    No templates available
                  </Typography>
                </Grid>
              ) : (
                formTemplates.map((tmpl) => (
                  <Grid size={12} key={tmpl.type}>
                    <Paper
                      sx={{
                        p: 2.5,
                        borderRadius: 3,
                        boxShadow: selectedTemplate?.type === tmpl.type ? '0 8px 25px rgba(0,0,0,0.06)' : 'none',
                        border: selectedTemplate?.type === tmpl.type ? '2px solid' : '1px solid',
                        borderColor: selectedTemplate?.type === tmpl.type ? '#00D5C0' : 'divider',
                        transition: 'all 0.2s',
                        cursor: 'pointer',
                        '&:hover': { boxShadow: '0 8px 25px rgba(0,0,0,0.06)', borderColor: '#00D5C0' },
                      }}
                      onClick={() => { setSelectedTemplate(tmpl); setFormDirectorId('') }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box sx={{ color: selectedTemplate?.type === tmpl.type ? '#00D5C0' : 'text.secondary' }}>
                          {tmpl.icon}
                        </Box>
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#1E293B' }}>
                            {tmpl.label}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {tmpl.description}
                          </Typography>
                        </Box>
                      </Box>
                    </Paper>
                  </Grid>
                ))
              )}
            </Grid>
          </Box>

          <Box sx={{ flex: 1, overflow: 'auto' }}>
            {selectedTemplate ? (
              <Box>
                <Typography variant="h6" sx={{ mb: 3, fontWeight: 600, color: '#1E293B' }}>
                  {selectedTemplate.label} — Generate
                </Typography>
                <Grid container spacing={2} sx={{ maxWidth: 500 }}>
                  <Grid size={12}>
                    <TextField fullWidth size="small" label="Company" value={companyName} disabled />
                  </Grid>
                  {selectedTemplate?.type === 'director' && (
                    <Grid size={12}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Select Director</InputLabel>
                        <Select
                          value={formDirectorId}
                          label="Select Director"
                          onChange={(e) => setFormDirectorId(e.target.value)}
                          renderValue={(selected) => {
                            if (!selected) return <em style={{ color: '#9ca3af' }}>Choose a director</em>
                            const dir = (directors || []).find((d) => (d.id || d._id || d.directorName) === selected)
                            return dir ? (dir.directorName || dir.name) : selected
                          }}
                        >
                          {!directors || directors.length === 0 ? (
                            <MenuItem disabled>No directors found for this company</MenuItem>
                          ) : (
                            directors.map((d) => {
                              const did = d.id || d._id || d.directorName
                              return (
                                <MenuItem key={did} value={did}>
                                  {d.directorName || d.name}
                                  {d.din && (
                                    <Chip label={`DIN: ${d.din}`} size="small" sx={{ ml: 1, height: 18, fontSize: 10, bgcolor: '#F3F4F6', color: '#374151', fontWeight: 600 }} />
                                  )}
                                </MenuItem>
                              )
                            })
                          )}
                        </Select>
                      </FormControl>
                    </Grid>
                  )}
                  <Grid size={12}>
                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <Button
                        variant="contained"
                        onClick={handleGenerateForm}
                        disabled={generateFormMutation.isPending}
                        startIcon={generateFormMutation.isPending ? <CircularProgress size={18} /> : null}
                      >
                        {generateFormMutation.isPending ? 'Generating...' : 'Preview'}
                      </Button>
                      <Button variant="outlined" onClick={handleDownload} disabled={!generatedContent}>
                        Download HTML
                      </Button>
                    </Box>
                  </Grid>
                </Grid>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'text.secondary' }}>
                <Typography variant="body1">Select a form template from the left panel</Typography>
              </Box>
            )}
          </Box>
        </Box>

        <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>Form Preview — {selectedTemplate?.label}</DialogTitle>
          <DialogContent>
            {generatedContent ? (
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, maxHeight: 500, overflow: 'auto', bgcolor: '#fff', p: 2 }}>
                <div
                  ref={previewRef}
                  contentEditable
                  suppressContentEditableWarning
                  dangerouslySetInnerHTML={{ __html: extractInnerContent(generatedContent) }}
                  style={{ outline: 'none', minHeight: 460, fontFamily: '"Calibri", "Calibri Regular", sans-serif', lineHeight: 1.5, color: '#111' }}
                />
              </Box>
            ) : (
              <Alert severity="info">No content to display</Alert>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPreviewOpen(false)}>Close</Button>
            <Button variant="contained" onClick={handleDownload} startIcon={<Description />}>
              Download
            </Button>
          </DialogActions>
        </Dialog>
      </TabPanel>

      <ConfirmDialog
        open={forwardDialog}
        title="Forward to Client?"
        message={`This will convert "${companyName}" back to a client. The company record will be marked as 'converted_to_client' and a new client record will be created with all directors, shareholders, and KYC data.`}
        confirmLabel="Forward"
        confirmColor="success"
        loading={forwardMutation.isPending}
        onConfirm={() => forwardMutation.mutate()}
        onCancel={() => setForwardDialog(false)}
      />
    </Box>
  )
}
