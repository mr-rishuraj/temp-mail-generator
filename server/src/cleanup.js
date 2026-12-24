import { supabase } from './supabase.js';

async function deleteExpiredInboxes() {
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('inboxes')
    .delete()
    .lt('expires_at', now)
    .select('id, address');

  if (error) {
    console.error('[cleanup] Failed to delete expired inboxes:', error.message);
    return;
  }

  if (data?.length > 0) {
    console.log(`[cleanup] Deleted ${data.length} expired inbox(es)`);
  }
}

export function startCleanupJob(intervalMs = 30_000) {
  deleteExpiredInboxes();
  const timer = setInterval(deleteExpiredInboxes, intervalMs);
  timer.unref();
  return timer;
}
