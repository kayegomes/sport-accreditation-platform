import cron from 'node-cron';
import * as db from './db';
import { sendD4Notification } from './emailService';

/**
 * Daily D-4 alert job.
 * Runs every day at 08:00 (America/Sao_Paulo).
 * Finds all active events whose registrationDeadline is tomorrow and
 * sends an email to every supplier linked to those events.
 */
export function startCronJobs() {
  // Run at 08:00 every day (server time — UTC-3 in production)
  cron.schedule('0 8 * * *', async () => {
    console.log('[Cron] Running D-4 deadline alert job...');
    try {
      const events = await db.getEventsWithDeadlineTomorrow();
      if (events.length === 0) {
        console.log('[Cron] No events with deadline tomorrow. Skipping.');
        return;
      }

      console.log(`[Cron] Found ${events.length} event(s) with deadline tomorrow.`);

      for (const event of events) {
        console.log(`[Cron] Sending D-4 notification for event: ${event.name} (id=${event.id})`);
        await sendD4Notification(event.id);
      }

      console.log('[Cron] D-4 alert job completed successfully.');
    } catch (err) {
      console.error('[Cron] D-4 alert job failed:', err);
    }
  }, {
    timezone: 'America/Sao_Paulo',
  });

  console.log('[Cron] D-4 deadline alert job scheduled (daily at 08:00 BRT).');
}
