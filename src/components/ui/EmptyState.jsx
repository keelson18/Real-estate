import { Box, Button, Paper, Typography } from '@mui/material'

export default function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <Paper elevation={0} className={className} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, px: 2, textAlign: 'center', bgcolor: 'transparent' }}>
      {Icon && (
        <Box sx={{ width: 56, height: 56, bgcolor: 'action.hover', borderRadius: 3, display: 'grid', placeItems: 'center', mb: 2, color: 'text.secondary' }}>
          <Icon className="w-7 h-7 text-neutral-400 dark:text-neutral-500" />
        </Box>
      )}
      <Typography variant="h6" fontWeight={700}>{title}</Typography>
      {description && <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 340, my: 1 }}>{description}</Typography>}
      {action}
    </Paper>
  )
}
