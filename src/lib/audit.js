import { supabase } from './supabase'

export async function writeAuditLog(params) {
  try {
    if (!supabase) return
    const { actorId, actorEmail, action, targetType, targetId, targetLabel, metadata } = params
    await supabase.from('audit_logs').insert({
      actor_id:     actorId,
      actor_email:  actorEmail,
      action,
      target_type:  targetType ?? null,
      target_id:    targetId ?? null,
      target_label: targetLabel ?? null,
      metadata:     metadata ?? null,
    })
  } catch (_) {
    // Fire-and-forget: errors are non-fatal (audit log failures must not block user actions)
  }
}

