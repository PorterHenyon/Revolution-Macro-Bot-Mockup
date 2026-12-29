// Deletes finished applications, handled contact messages and expired security records. Schedule daily.
import "./env";
import { asSystem, closeDb } from "../src/lib/db";
import { retentionDays, supportDays } from "../src/lib/env";
import { eraseOldTickets } from "../src/lib/services/support";

const days = retentionDays();
const counts = await asSystem(async (tx) => {
  const apps = await tx.query("delete from applications where status in ('accepted','not_selected','withdrawn') and updated_at < now() - make_interval(days => $1) returning id", [days]);
  const msgs = await tx.query("delete from contact_messages where handled_at < now() - make_interval(days => $1) returning id", [days]);
  await tx.query("delete from sessions where expires_at < now()");
  await tx.query("delete from auth_tokens where expires_at < now()");
  await tx.query("delete from rate_limits where window_start < now() - interval '2 days'");
  return { applications: apps.length, messages: msgs.length };
});
console.log(`Retention (${days} days): removed ${counts.applications} applications, ${counts.messages} contact messages.`);
console.log(`Support (${supportDays()} days after solving): erased ${await eraseOldTickets(supportDays())} tickets.`);
await closeDb();
