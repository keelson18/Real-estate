import { supabase } from './supabase'

/**
 * Inserts a notification_log row so the owner sees an in-app alert.
 * Also auto-reveals the buyer's contact info to the seller on first message.
 */
export async function triggerOwnerNotification(params) {
  try {
    if (!supabase) return
    const { ownerId, renterId, propertyId, triggerType, renterName, propertyTitle } = params

    const msg =
      triggerType === 'view_request'
        ? `${renterName} has requested to view your property "${propertyTitle}". Log in to respond.`
        : `You have a new message from ${renterName} regarding "${propertyTitle}".`

    await supabase.from('notification_logs').insert({
      owner_id:     ownerId,
      renter_id:    renterId,
      property_id:  propertyId,
      trigger_type: triggerType,
      channel:      'sms',
      message:      msg,
      status:       'sent',
    })
  } catch (_) {}
}

/**
 * Auto-shares buyer's contact info with the seller on their first message.
 * Uses ON CONFLICT DO NOTHING — safe to call on every message send.
 */
export async function revealBuyerContact(params) {
  try {
    if (!supabase) return
    const { sellerId, buyerId, propertyId, buyerName, buyerEmail, buyerPhone } = params
    await supabase.from('seller_contact_reveals').insert({
      seller_id:   sellerId,
      buyer_id:    buyerId,
      property_id: propertyId,
      buyer_name:  buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
    })
  } catch (_) {}
}

