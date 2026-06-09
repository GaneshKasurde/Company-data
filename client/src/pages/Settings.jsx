import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSnackbar } from 'notistack'
import {
  Box,
  Typography,
  Paper,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Button,
  Divider,
  CircularProgress,
  Grid,
} from '@mui/material'
import { Save, Storage, Settings as SettingsIcon, Notifications } from '@mui/icons-material'
import { api } from '../api/client'

const STORAGE_KEY = 'formaflow_settings'

const defaults = {
  defaultCurrency: 'INR',
  fiscalYearStart: 'April',
  dateFormat: 'DD/MM/YYYY',
  emailNotifications: true,
  dashboardRefreshInterval: '60',
}

export default function Settings() {
  const { enqueueSnackbar } = useSnackbar()

  const { data: config, isLoading: configLoading } = useQuery({
    queryKey: ['config'],
    queryFn: () => api('/config'),
  })

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults
    } catch {
      return defaults
    }
  })

  const dataDirectory = config?.dataDirectory || config?.data_directory || config?.storagePath || ''

  const handleChange = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setSettings((prev) => ({ ...prev, [field]: value }))
  }

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
      enqueueSnackbar('Settings saved successfully', { variant: 'success' })
    } catch {
      enqueueSnackbar('Failed to save settings', { variant: 'error' })
    }
  }

  if (configLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <Typography variant="h5" sx={{ mb: 3, fontWeight: 700 }}>
        Settings
      </Typography>

      <Paper sx={{ p: 3, mb: 3, borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <Storage color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Storage Settings
          </Typography>
        </Box>
        <Divider sx={{ mb: 2 }} />
        <TextField
          fullWidth
          size="small"
          label="Data Directory"
          value={dataDirectory}
          InputProps={{ readOnly: true }}
          helperText="Data directory is configured on the server. Contact your system administrator to change it."
          sx={{ mb: 1 }}
        />
      </Paper>

      <Paper sx={{ p: 3, mb: 3, borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <SettingsIcon color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Application Settings
          </Typography>
        </Box>
        <Divider sx={{ mb: 2 }} />
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Default Currency</InputLabel>
              <Select
                value={settings.defaultCurrency}
                label="Default Currency"
                onChange={handleChange('defaultCurrency')}
              >
                <MenuItem value="INR">INR</MenuItem>
                <MenuItem value="USD">USD</MenuItem>
                <MenuItem value="EUR">EUR</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Fiscal Year Start</InputLabel>
              <Select
                value={settings.fiscalYearStart}
                label="Fiscal Year Start"
                onChange={handleChange('fiscalYearStart')}
              >
                <MenuItem value="April">April</MenuItem>
                <MenuItem value="January">January</MenuItem>
                <MenuItem value="July">July</MenuItem>
                <MenuItem value="October">October</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Date Format</InputLabel>
              <Select
                value={settings.dateFormat}
                label="Date Format"
                onChange={handleChange('dateFormat')}
              >
                <MenuItem value="DD/MM/YYYY">DD/MM/YYYY</MenuItem>
                <MenuItem value="MM/DD/YYYY">MM/DD/YYYY</MenuItem>
                <MenuItem value="YYYY-MM-DD">YYYY-MM-DD</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: 3, mb: 3, borderRadius: 4, boxShadow: '0 8px 25px rgba(0,0,0,0.06)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <Notifications color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Notification Settings
          </Typography>
        </Box>
        <Divider sx={{ mb: 2 }} />
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 6 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.emailNotifications}
                  onChange={handleChange('emailNotifications')}
                />
              }
              label="Email Notifications"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Dashboard Refresh Interval</InputLabel>
              <Select
                value={settings.dashboardRefreshInterval}
                label="Dashboard Refresh Interval"
                onChange={handleChange('dashboardRefreshInterval')}
              >
                <MenuItem value="30">30s</MenuItem>
                <MenuItem value="60">60s</MenuItem>
                <MenuItem value="300">5min</MenuItem>
                <MenuItem value="900">15min</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="contained"
          size="large"
          startIcon={<Save />}
          onClick={handleSave}
        >
          Save Settings
        </Button>
      </Box>
    </Box>
  )
}
