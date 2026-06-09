import { useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  Box, AppBar, Toolbar, Typography, IconButton, Avatar, Drawer,
  List, ListItemButton, ListItemIcon, ListItemText, Tooltip,
  TextField, InputAdornment, Badge,
} from '@mui/material'
import {
  Menu as MenuIcon, Search, Notifications, Dashboard, People, Business,
  Assignment, BusinessCenter, Description, BarChart,
  Settings, AdminPanelSettings, Gavel, TrackChanges, Logout,
} from '@mui/icons-material'

const navItems = [
  { label: 'Dashboard', icon: <Dashboard />, path: '/' },
  { label: 'Leads', icon: <People />, path: '/leads' },
  { label: 'Clients', icon: <Business />, path: '/clients' },
  { label: 'Service Requests', icon: <Assignment />, path: '/service-requests' },
  { label: 'Company Info', icon: <BusinessCenter />, path: '/companies' },
  { label: 'Form Generator', icon: <Description />, path: '/forms' },
  { label: 'Reports', icon: <BarChart />, path: '/reports' },
  { label: 'Users', icon: <AdminPanelSettings />, path: '/users' },
  { label: 'Roles', icon: <Gavel />, path: '/roles' },
  { label: 'Settings', icon: <Settings />, path: '/settings' },
  { label: 'Audit Logs', icon: <TrackChanges />, path: '/audit-logs' },
]

export default function Layout() {
  const [expanded, setExpanded] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  const currentPage = navItems.find((item) => isActive(item.path))

  return (
    <Box sx={{ bgcolor: '#F8FAFC', minHeight: '100vh' }}>
      <Box sx={{ display: 'flex', maxWidth: 1600, mx: 'auto', minHeight: '100vh' }}>
        <Drawer
          variant="permanent"
          sx={{
            width: expanded ? 260 : 80,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: expanded ? 260 : 80,
              transition: 'width 0.3s ease',
              boxSizing: 'border-box',
              bgcolor: '#FFFFFF',
              borderRight: '1px solid #F1F5F9',
              overflowX: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            },
          }}
        >
          {expanded ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 2 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: '#00D5C0', color: '#fff', fontWeight: 700, fontSize: 16, borderRadius: 2 }}>
                F
              </Avatar>
              <IconButton onClick={() => setExpanded(false)} sx={{ color: '#94A3B8' }}>
                <MenuIcon />
              </IconButton>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 2, pb: 1, gap: 0.5 }}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: '#00D5C0', color: '#fff', fontWeight: 700, fontSize: 14, borderRadius: 2 }}>
                F
              </Avatar>
              <IconButton onClick={() => setExpanded(true)} sx={{ color: '#94A3B8' }}>
                <MenuIcon />
              </IconButton>
            </Box>
          )}

          <List sx={{ flex: 1, px: expanded ? 1.5 : 1, py: 0 }}>
            {navItems.map((item) => {
              const active = isActive(item.path)
              return (
                <Tooltip key={item.path} title={expanded ? '' : item.label} placement="right" arrow disableHoverListener={expanded}>
                  <ListItemButton
                    onClick={() => navigate(item.path)}
                    sx={{
                      justifyContent: expanded ? 'flex-start' : 'center',
                      px: expanded ? 2 : 0,
                      py: 1.2,
                      borderRadius: 2,
                      mb: 0.3,
                      minHeight: 44,
                      bgcolor: active ? '#F0FDFA' : 'transparent',
                      '&:hover': { bgcolor: '#F8FAFC' },
                    }}
                  >
                    <ListItemIcon sx={{
                      minWidth: expanded ? 40 : 0,
                      justifyContent: 'center',
                      color: active ? '#00D5C0' : '#94A3B8',
                      '& .MuiSvgIcon-root': { fontSize: 20 },
                    }}>
                      {item.icon}
                    </ListItemIcon>
                    {expanded && (
                      <ListItemText
                        primary={item.label}
                        sx={{
                          '& .MuiListItemText-primary': {
                            fontSize: '0.875rem',
                            fontWeight: active ? 600 : 400,
                            color: active ? '#00D5C0' : '#94A3B8',
                          },
                        }}
                      />
                    )}
                  </ListItemButton>
                </Tooltip>
              )
            })}
          </List>

          <Box sx={{ px: expanded ? 1.5 : 1, pb: 2 }}>
            <Tooltip title={expanded ? '' : 'Logout'} placement="right" arrow disableHoverListener={expanded}>
              <ListItemButton
                sx={{
                  justifyContent: expanded ? 'flex-start' : 'center',
                  px: expanded ? 2 : 0,
                  py: 1.2,
                  borderRadius: 2,
                  minHeight: 44,
                  '&:hover': { bgcolor: '#F8FAFC' },
                }}
              >
                <ListItemIcon sx={{
                  minWidth: expanded ? 40 : 0,
                  justifyContent: 'center',
                  color: '#94A3B8',
                  '& .MuiSvgIcon-root': { fontSize: 20 },
                }}>
                  <Logout />
                </ListItemIcon>
                {expanded && (
                  <ListItemText
                    primary="Logout"
                    sx={{ '& .MuiListItemText-primary': { fontSize: '0.875rem', fontWeight: 400, color: '#94A3B8' } }}
                  />
                )}
              </ListItemButton>
            </Tooltip>
          </Box>
        </Drawer>

        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <AppBar position="sticky" elevation={0} sx={{ bgcolor: '#FFFFFF', borderBottom: '1px solid #F1F5F9', color: '#1A202C' }}>
            <Toolbar sx={{ height: 70, px: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="h5" sx={{ fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                {currentPage?.label || 'Dashboard'}
              </Typography>
              <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                <TextField
                  placeholder="Search..."
                  size="small"
                  slotProps={{
                    input: {
                      startAdornment: <InputAdornment position="start"><Search sx={{ color: '#94A3B8', fontSize: 20 }} /></InputAdornment>,
                      sx: { borderRadius: '50px', bgcolor: '#F8FAFC', height: 44, width: 320, fontSize: '0.85rem', '& fieldset': { border: 'none' } },
                    },
                  }}
                />
              </Box>
              <IconButton sx={{ color: '#94A3B8' }}>
                <Badge badgeContent={3} color="error">
                  <Notifications />
                </Badge>
              </IconButton>
              <Avatar sx={{ width: 38, height: 38, bgcolor: '#5B5BF7', color: '#fff', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>
                AU
              </Avatar>
            </Toolbar>
          </AppBar>

          <Box sx={{ flex: 1, p: 3, overflow: 'auto' }}>
            <Outlet />
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
