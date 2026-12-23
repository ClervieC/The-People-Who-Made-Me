import "server-only";
import { db, getSettings } from "./db";
import { sendLetterReminder, sendReminder } from "./email";
import { inviteFresh } from "./invitations";
import type { Participant } from "./session";

type Due = Participant & { email: string; invitation_id: string; invited_on: Date; by_message: boolean; has_content: boolean; finished: boolean };

/**
 * Sends today's reminder, if there is one. Runs daily and picks up anyone a
 * previous run missed, for up to five days. Nobody gets the same one twice.
 */
export async function sendDueReminders() {
  const settings = await getSettings();
  if (settings.deadline_passed) return { sent: 0, failed: 0 };
  const [reminder] = await db()<{ day: string; audience: string }[]>`
    select send_on::text as day, audience from public.reminders,
      lateral (select (now() at time zone ${settings.timezone})::date as today) t
    where send_on <= today and send_on > today - 5
    order by send_on desc limit 1`;
  if (!reminder) return { sent: 0, failed: 0 };

  const people = await db()<Due[]>`
    select p.id, p.first_name, p.last_name, p.email, p.language,
      i.id as invitation_id, i.created_at as invited_on, i.by_message,
      c.participant_id is not null as has_content, c.submitted_at is not null as finished
    from public.participants p
    join lateral (select * from public.invitations where participant_id = p.id and revoked_at is null
      order by created_at desc limit 1) i on true
    left join public.contributions c on c.participant_id = p.id
    left join public.letters l on l.participant_id = p.id
    where case ${reminder.audience}
        when 'everyone' then true
        when 'letters' then l.choice = 'yes' and l.status is distinct from 'sent' and l.delivered_at is null
        else c.submitted_at is null end
      and p.email is not null
      -- Someone invited in the last few days doesn't need a nudge yet.
      and (select min(created_at) from public.invitations where participant_id = p.id)
        < (${reminder.day}::date - 2)::timestamp at time zone ${settings.timezone}
      and not exists (select 1 from public.reminder_deliveries d where d.participant_id = p.id and d.send_on = ${reminder.day}::date)
    order by p.created_at`;

  const summer = reminder.audience === "summer";
  let sent = 0, failed = 0;
  for (const person of people) {
    // Claimed before sending: a crash or a second run can skip someone, but never email them twice.
    const claimed = await db()`insert into public.reminder_deliveries (send_on, participant_id)
      values (${reminder.day}::date, ${person.id}) on conflict do nothing returning 1`;
    if (!claimed.length) continue;
    try {
      const invitation = { id: person.invitation_id, on: person.invited_on, byMessage: person.by_message };
      if (reminder.audience === "letters") await sendLetterReminder(person, settings, invitation);
      // Nothing written yet: a fresh link can go straight into the email. It would switch off
      // one sent by WhatsApp, perhaps to someone who rarely reads email, so that one is kept.
      else if (person.has_content || person.by_message) await sendReminder(person, settings, invitation, person.finished ? "finished" : person.has_content ? "started" : "empty", summer);
      else await inviteFresh(person, settings, summer ? "summer" : "reminder");
      sent++;
    } catch (e) {
      failed++;
      console.error("A reminder could not be sent:", e instanceof Error ? e.message : e);
      await db()`delete from public.reminder_deliveries where send_on = ${reminder.day}::date and participant_id = ${person.id}`;
      if (failed >= 5 && !sent) break; // email is down; tomorrow's run tries again
    }
  }
  return { sent, failed };
}
