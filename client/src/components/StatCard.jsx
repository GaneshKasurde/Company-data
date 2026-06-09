import { Box, Typography, Paper } from '@mui/material'

export default function StatCard({ label, value, trend, color, icon, onClick }) {
  const isPositive = trend >= 0
  return (
    <Paper
      onClick={onClick}
      sx={{
        p: 2,
        borderRadius: '16px',
        height: 120,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.2s ease',
        boxShadow: '0 1px 4px rgba(0,0,0,0.06), 0 2px 10px rgba(0,0,0,0.04)',
        '&:hover': onClick ? {
          transform: 'translateY(-2px)',
          boxShadow: '0 12px 35px rgba(0,0,0,0.1)',
        } : {},
        display: 'flex',
        alignItems: 'center',
        gap: 2,
      }}
    >
      <Box sx={{
        width: 46,
        height: 46,
        borderRadius: '12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: `linear-gradient(135deg, ${color}, ${color}99)`,
        color: '#fff',
        '& .MuiSvgIcon-root': { fontSize: 22 },
        flexShrink: 0,
      }}>
        {icon}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, color: '#94A3B2', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {label}
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, fontSize: '1.5rem', color: '#1E293B', lineHeight: 1.2 }}>
          {value ?? 0}
        </Typography>
        {trend !== undefined && trend !== null && (
          <Typography variant="caption" sx={{
            fontWeight: 600,
            color: isPositive ? '#22C55E' : '#EF4444',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.25,
            mt: 0.25,
          }}>
            {isPositive ? '▲' : '▼'} {Math.abs(trend)}%
          </Typography>
        )}
      </Box>
    </Paper>
  )
}
