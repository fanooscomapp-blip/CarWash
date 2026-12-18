import cron from 'node-cron';
import { sweepSubscriptions } from './saasService.js';
import { runTrialEmails } from './saasEmails.js';
import { sql } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { refreshStatuses } from './subscriptionService.js';
import { systemAudit } from '../lib/audit.js';
import { runReminderAutomation } from './renewalLinkService.js';
import { getSetting } from './settingsService.js';
import { runScheduledAssignment } from './assignmentService.js';
import { config } from '../lib/config.js';

// Nightly automation: recompute subscription statuses for every company and raise in-app notices for newly expiring/expired ones.
// SMS reminders (Phase 4) hook into the same place: smsService.sendExpiryReminders(companyId).
export async function runDailyAutomation() {
  await sweepSubscriptions().catch((e) => console.error('subscription sweep failed', e));
  await runTrialEmails().catch((e) => console.error('trial emails failed', e));
  const companies = await db.select({ id: schema.companies.id }).from(schema.companies);
  for (const { id } of companies) {
    const before = await db.execute(sql`SELECT id, status FROM subscriptions WHERE company_id = ${id}`).then((r) => r.rows || r);
    await refreshStatuses(id);
    const after = await db.execute(sql`SELECT id, status, subscription_code FROM subscriptions WHERE company_id = ${id}`).then((r) => r.rows || r);
    const changed = after.filter((a) => before.find((b) => b.id === a.id)?.status !== a.status);
    for (const c of changed) {
      if (c.status === 'expiring_soon' || c.status === 'expired') {
        await db.insert(schema.notifications).values({ companyId: id, type: `subscription.${c.status}`, title: `Subscription ${c.subscription_code} is ${c.status.replace('_', ' ')}`, entityType: 'subscription', entityId: c.id });
      }
    }
    if (changed.length) await systemAudit(id, { action: 'automation.status_refresh', entityType: 'subscription', after: { changed: changed.length } });
    // Reminders go out only from the configured hour onwards (default 10:00 local), never in the middle of the night
    const notif = await getSetting(id, 'notifications');
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: 'numeric', hour12: false }).format(new Date())) % 24;
    if (hour >= Number(notif.reminderHour ?? 10)) await runReminderAutomation(id).catch((e) => console.error('reminder automation failed', e));
  }
}

export function startSchedulers() {
  // 00:05 every day (server time) + hourly safety refresh
  cron.schedule('5 0 * * *', () => runDailyAutomation().catch((e) => console.error('daily automation failed', e)));
  cron.schedule('0 * * * *', () => runDailyAutomation().catch((e) => console.error('hourly automation failed', e)));
  // Every hour on the hour: companies whose assignHour matches get tomorrow's tasks distributed
  cron.schedule('2 * * * *', () => { const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: 'numeric', hour12: false }).format(new Date())) % 24; runScheduledAssignment(h).catch((e) => console.error('scheduled assignment failed', e)); });
}
