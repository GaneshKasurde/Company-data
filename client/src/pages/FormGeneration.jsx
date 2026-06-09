import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box,
  Typography,
  Paper,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
} from '@mui/material'
import { Description } from '@mui/icons-material'
import { api } from '../api/client'

export default function FormGeneration() {
  const { enqueueSnackbar } = useSnackbar()
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [clientId, setClientId] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [generatedContent, setGeneratedContent] = useState('')
  const [formTemplates, setFormTemplates] = useState([])

  const { data: clients = [], isLoading: clientsLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => api('/clients'),
  })

  const { data: companies = [], isLoading: companiesLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => api('/companies'),
  })

  useQuery({
    queryKey: ['form-templates'],
    queryFn: async () => {
      const t = await api('/forms')
      const mapped = (t || []).map((tmpl) => ({ ...tmpl, label: tmpl.label || tmpl.name, icon: <Description /> }))
      setFormTemplates(mapped)
      return mapped
    },
  })

  const generateMutation = useMutation({
    mutationFn: (body) => api('/forms/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    onSuccess: (data) => {
      setGeneratedContent(data.html || data.content || JSON.stringify(data))
      setPreviewOpen(true)
      enqueueSnackbar('Form generated successfully', { variant: 'success' })
    },
    onError: (err) => {
      enqueueSnackbar(err.message || 'Failed to generate form', { variant: 'error' })
    },
  })

  const handleGenerate = () => {
    if (!selectedTemplate || !clientId || !companyId) {
      enqueueSnackbar('Please select a template, client, and company', { variant: 'warning' })
      return
    }
    generateMutation.mutate({
      formType: selectedTemplate.type,
      clientId,
      companyId,
    })
  }

  const handleDownload = () => {
    // Create a complete HTML document with Word-friendly formatting
    const htmlContent = `
<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset='utf-8'>
  <title>${selectedTemplate?.label || 'Form'}</title>
  <style>
    body { font-family: 'Calibri', 'Calibri Regular', sans-serif; line-height: 1.6; padding: 20px; }
    table { border-collapse: collapse; width: 100%; margin: 10px 0; }
    th, td { border: 1px solid #000; padding: 8px; text-align: left; }
    th { background-color: #f0f0f0; font-weight: bold; }
  </style>
</head>
<body>
${generatedContent}
</body>
</html>`;
    
    const blob = new Blob([htmlContent], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedTemplate?.label || 'form'}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Box sx={{ display: 'flex', gap: 3, height: 'calc(100vh - 120px)' }}>
      <Box sx={{ width: 340, flexShrink: 0, overflow: 'auto' }}>
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
          Form Templates
        </Typography>
        <Grid container spacing={1.5}>
          {formTemplates.map((tmpl) => (
            <Grid size={12} key={tmpl.type}>
              <Paper
                sx={{
                  p: 3,
                  borderRadius: 4,
                  boxShadow: selectedTemplate?.type === tmpl.type ? '0 8px 25px rgba(0,0,0,0.06)' : 'none',
                  border: selectedTemplate?.type === tmpl.type ? '2px solid' : '1px solid',
                  borderColor: selectedTemplate?.type === tmpl.type ? 'primary.main' : 'divider',
                  transition: 'all 0.2s',
                  '&:hover': { boxShadow: '0 8px 25px rgba(0,0,0,0.06)', borderColor: 'primary.main' },
                }}
              >
                <Box
                  onClick={() => setSelectedTemplate(tmpl)}
                  sx={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5 }}
                >
                  <Box sx={{ color: selectedTemplate?.type === tmpl.type ? 'primary.main' : 'text.secondary' }}>
                    {tmpl.icon}
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                      {tmpl.label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {tmpl.description}
                    </Typography>
                  </Box>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Box>

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {selectedTemplate ? (
          <Box>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              {selectedTemplate.label} — Generate
            </Typography>

            <Grid container spacing={2} sx={{ maxWidth: 500 }}>
              <Grid size={12}>
                <FormControl fullWidth size="small">
                  <InputLabel>Select Client</InputLabel>
                  <Select
                    value={clientId}
                    label="Select Client"
                    onChange={(e) => setClientId(e.target.value)}
                  >
                    {clientsLoading ? (
                      <MenuItem disabled>Loading...</MenuItem>
                    ) : clients.length === 0 ? (
                      <MenuItem disabled>No clients found</MenuItem>
                    ) : (
                      clients.map((c) => {
                        const cid = c.id || c._id || c.name;
                        return (
                          <MenuItem key={cid} value={cid}>
                            {c.name || c.companyName || c.clientName || `Client #${cid}`}
                          </MenuItem>
                        );
                      })
                    )}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={12}>
                <FormControl fullWidth size="small">
                  <InputLabel>Select Company</InputLabel>
                  <Select
                    value={companyId}
                    label="Select Company"
                    onChange={(e) => setCompanyId(e.target.value)}
                  >
                    {companiesLoading ? (
                      <MenuItem disabled>Loading...</MenuItem>
                    ) : companies.length === 0 ? (
                      <MenuItem disabled>No companies found</MenuItem>
                    ) : (
                      companies.map((c) => {
                        const cname = c.name || c.companyName || c.proposedName1;
                        return (
                          <MenuItem key={cname} value={cname}>
                            {cname || `Company #${c.id || c._id}`}
                          </MenuItem>
                        );
                      })
                    )}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={12}>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Button
                    variant="contained"
                    onClick={handleGenerate}
                    disabled={generateMutation.isPending}
                    startIcon={generateMutation.isPending ? <CircularProgress size={18} /> : null}
                  >
                    {generateMutation.isPending ? 'Generating...' : 'Preview'}
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={handleDownload}
                    disabled={!generatedContent}
                  >
                    Download Word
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

      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Form Preview — {selectedTemplate?.label}</DialogTitle>
        <DialogContent>
          {generatedContent ? (
            <Box
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: 2,
                maxHeight: 500,
                overflow: 'auto',
                bgcolor: '#fafafa',
              }}
            >
              <Typography
                component="div"
                variant="body2"
                sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: 13 }}
              >
                {generatedContent}
              </Typography>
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
    </Box>
  )
}
