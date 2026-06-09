import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material'
import { SnackbarProvider } from 'notistack'
import App from './App.jsx'

const theme = createTheme({
  palette: {
    primary: { main: '#00D5C0', light: '#00E0CC', dark: '#00C4B0' },
    secondary: { main: '#5B5BF7', light: '#7C7CF8', dark: '#4A4AD6' },
    success: { main: '#22C55E' },
    warning: { main: '#F59E0B' },
    error: { main: '#EF4444' },
    background: { default: '#F0F4F5', paper: '#FFFFFF' },
    text: { primary: '#1A202C', secondary: '#718096' },
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 700, fontSize: '1.75rem', letterSpacing: '-0.02em' },
    h5: { fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.01em' },
    h6: { fontWeight: 600, fontSize: '1.1rem' },
    subtitle1: { fontWeight: 600, fontSize: '0.95rem', color: '#1A202C' },
    body1: { fontSize: '0.9rem', color: '#4A5568' },
    body2: { fontSize: '0.85rem', color: '#718096' },
    caption: { fontSize: '0.75rem', color: '#A0AEC0', fontWeight: 500 },
  },
  shape: { borderRadius: 14 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          background: 'linear-gradient(135deg, #EEF6F7 0%, #F5F7FA 50%, #F3F4F6 100%)',
          minHeight: '100vh',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.875rem',
          borderRadius: 14,
          height: 44,
          padding: '0 24px',
          boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
          '&:hover': { boxShadow: '0 8px 25px rgba(0,0,0,0.12)' },
        },
        containedPrimary: {
          background: '#00D5C0',
          color: '#fff',
          '&:hover': { background: '#00C4B0' },
        },
        containedSecondary: {
          background: '#5B5BF7',
          color: '#fff',
          '&:hover': { background: '#4A4AD6' },
        },
        containedSuccess: {
          background: '#22C55E',
          color: '#fff',
          '&:hover': { background: '#16A34A' },
        },
        containedError: {
          background: '#EF4444',
          color: '#fff',
          '&:hover': { background: '#DC2626' },
        },
        outlined: {
          boxShadow: 'none',
          borderColor: '#E2E8F0',
          '&:hover': { borderColor: '#00D5C0', background: 'rgba(0,213,192,0.04)' },
        },
        text: { boxShadow: 'none', '&:hover': { background: 'rgba(0,213,192,0.06)' } },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 20,
          boxShadow: '0 8px 25px rgba(0,0,0,0.06)',
          background: '#FFFFFF',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 20 },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 14,
            background: '#F8FAFC',
            height: 48,
            fontSize: '0.875rem',
            '& fieldset': { borderColor: '#E5E7EB', borderWidth: 1 },
            '&:hover fieldset': { borderColor: '#CBD5E1' },
            '&.Mui-focused fieldset': { borderColor: '#00D5C0', borderWidth: 2 },
            '&.Mui-focused': { boxShadow: '0 0 0 4px rgba(0,213,192,0.12)' },
          },
          '& .MuiInputLabel-root': { fontSize: '0.85rem', color: '#718096' },
          '& .MuiInputLabel-root.Mui-focused': { color: '#00D5C0' },
          '& .MuiSelect-select': { height: 48, display: 'flex', alignItems: 'center' },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: { borderRadius: 14 },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            fontWeight: 600,
            fontSize: '0.75rem',
            color: '#A0AEC0',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            background: '#F8FAFC',
            borderBottom: 'none',
            padding: '14px 16px',
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          padding: '12px 16px',
          fontSize: '0.875rem',
          color: '#4A5568',
          borderBottom: '1px solid #F1F5F9',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&:hover': { background: '#F8FAFC' },
          '&:last-child .MuiTableCell-root': { borderBottom: 'none' },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.7rem',
          height: 24,
          borderRadius: 8,
        },
        colorSuccess: { background: '#DEF7EC', color: '#0B6E4F' },
        colorWarning: { background: '#FEF3C7', color: '#92400E' },
        colorError: { background: '#FEE2E2', color: '#991B1B' },
        colorInfo: { background: '#E0F2FE', color: '#0C4A6E' },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.875rem',
          minHeight: 48,
          '&.Mui-selected': { color: '#00D5C0' },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { background: '#00D5C0', height: 3, borderRadius: 3 },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 24, padding: 8 },
      },
    },
    MuiDialogTitle: {
      styleOverrides: { root: { fontWeight: 700, fontSize: '1.1rem', padding: '16px 24px' } },
    },
    MuiDialogContent: {
      styleOverrides: { root: { padding: '8px 24px 16px' } },
    },
    MuiDialogActions: {
      styleOverrides: { root: { padding: '16px 24px', gap: 8 } },
    },
    MuiAvatar: {
      styleOverrides: {
        root: { borderRadius: 12 },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { borderRadius: 10, background: '#1A202C', fontSize: '0.75rem', padding: '8px 12px' },
      },
    },
  },
})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30000 },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <SnackbarProvider maxSnack={3} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
            <App />
          </SnackbarProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </BrowserRouter>
  </StrictMode>,
)
