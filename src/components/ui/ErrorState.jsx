import React from 'react'
import { AlertCircle, RefreshCw, WifiOff, SearchX, ArrowLeft } from 'lucide-react'
import { Alert, Box, Button, Paper, Typography } from '@mui/material'

export function ErrorState({
  title = 'Unable to load content',
  message = 'An error occurred while communicating with the server. Please check your connection and try again.',
  onRetry,
  retryLabel = 'Try Again',
  icon: CustomIcon,
  compact = false,
  className = '',
}) {
  const Icon = CustomIcon || AlertCircle

  if (compact) {
    return (
      <Alert severity="error" icon={<Icon size={20} />} className={className} sx={{ display: 'block', textAlign: 'center', borderRadius: 3, '& .MuiAlert-icon': { justifyContent: 'center' } }}>
        <Typography variant="subtitle2" fontWeight={700}>{title}</Typography>
        <Typography variant="body2" sx={{ my: 1 }}>{message}</Typography>
        {onRetry && <Button size="small" variant="outlined" onClick={onRetry} startIcon={<RefreshCw size={15} />}>{retryLabel}</Button>}
      </Alert>
    )
  }

  return (
    <Box className={className} sx={{ py: 8, px: 3, textAlign: 'center', maxWidth: 520, mx: 'auto' }}>
      <Box sx={{ width: 64, height: 64, bgcolor: 'error.light', color: 'error.dark', borderRadius: 4, display: 'grid', placeItems: 'center', mx: 'auto', mb: 2.5 }}><Icon size={30} /></Box>
      <Typography variant="h5" fontWeight={750} gutterBottom>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3, lineHeight: 1.7 }}>{message}</Typography>
      {onRetry && (
        <Button
          onClick={onRetry}
          variant="contained"
          startIcon={<RefreshCw size={16} />}
        >
          {retryLabel}
        </Button>
      )}
    </Box>
  )
}

export function PropertyGridError({ onRetry, error, title = 'Failed to load properties' }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 4, sm: 6 }, textAlign: 'center', my: 3, borderRadius: 4 }}>
      <Box sx={{ width: 56, height: 56, bgcolor: 'error.light', color: 'error.dark', borderRadius: 3, display: 'grid', placeItems: 'center', mx: 'auto', mb: 2 }}><WifiOff size={27} /></Box>
      <Typography variant="h6" fontWeight={750} gutterBottom>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460, mx: 'auto', mb: 3, lineHeight: 1.7 }}>
        {error || 'We could not fetch the latest property listings from the server. This may be due to a temporary network disruption.'}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1.5 }}>
        {onRetry && (
          <Button
            onClick={onRetry}
            variant="contained"
            startIcon={<RefreshCw size={16} />}
          >
            Reload Listings
          </Button>
        )}
      </Box>
    </Paper>
  )
}
