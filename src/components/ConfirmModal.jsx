import { AlertTriangle } from 'lucide-react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'

export default function ConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel, danger = true }) {
  return (
    <Dialog open onClose={onCancel} fullWidth maxWidth="xs" aria-labelledby="confirm-dialog-title">
      <DialogTitle id="confirm-dialog-title" sx={{ pb: 1 }}>{title}</DialogTitle>
      <DialogContent>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <AlertTriangle size={22} color={danger ? '#dc2626' : '#2563eb'} />
          <Typography color="text.secondary">{message}</Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onCancel} color="inherit">Cancel</Button>
        <Button onClick={onConfirm} variant="contained" color={danger ? 'error' : 'primary'}>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  )
}
