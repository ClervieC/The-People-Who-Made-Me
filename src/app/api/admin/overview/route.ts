import { db, getSettings, getVault } from "@/lib/server/db";
import { emailReady } from "@/lib/server/email";
import { route } from "@/lib/server/http";
import { storageUsage } from "@/lib/server/storage";
import { requireAdmin } from "@/lib/server/supabase";

/** Names and statuses only. Nothing encrypted, and no photo counts or sizes per person. */
export const GET = route(async () => {
  await requireAdmin();
  const [s, vault, storage, people] = await Promise.all([
    getSettings(),
    getVault(),
    storageUsage().catch((e) => { console.error("Storage could not be checked:", e); return null; }),
    db()`
      select p.id, p.first_name, p.last_name, p.email, p.language, p.reminded_at,
        i.sent_at, i.opened_at, i.id is not null as invited,
        (c.participant_id is not null or l.choice is not null) as started,
        c.participant_id is not null as has_content,
        c.submitted_at is not null as completed,
        l.choice as letter_choice, l.status as letter_status, l.delivered_at
      from public.participants p
      left join lateral (select * from public.invitations where participant_id = p.id and revoked_at is null
        order by created_at desc limit 1) i on true
      left join public.contributions c on c.participant_id = p.id
      left join public.letters l on l.participant_id = p.id
      order by lower(p.first_name), lower(p.last_name)`,
  ]);
  return {
    people, storage,
    deadline: s.deadline_at, revealAt: s.reveal_at, timezone: s.timezone,
    deadlinePassed: s.deadline_passed, revealed: s.reveal_passed && !!vault, vaultReady: !!vault,
    emailReady: emailReady(),
    addressReady: !!process.env.POSTAL_ADDRESS,
  };
});
