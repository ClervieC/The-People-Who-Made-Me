import { db, getSettings } from "@/lib/server/db";
import { route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";
import { requireAdmin } from "@/lib/server/supabase";

/** After the reveal: the vault key and the encrypted contributions, opened in the browser. */
export const GET = route(async () => {
  await requireAdmin();
  const privateKey = await releasedKey();
  const [settings, people] = await Promise.all([
    getSettings(),
    db()`
      select p.id, p.first_name, p.last_name, coalesce(p.email, '') as email, p.language,
        c.ciphertext, c.sealed_key, c.started_at, c.updated_at, c.submitted_at,
        l.choice as letter_choice, l.status as letter_status, l.delivered_at, l.transcript,
        coalesce((select json_agg(ph.id order by ph.uploaded_at) from public.photos ph
          where ph.participant_id = p.id and ph.uploaded_at is not null), '[]') as photo_ids,
        (select r.id from public.recordings r where r.participant_id = p.id and r.uploaded_at is not null) as voice_id,
        (select o.opened_at from public.openings o where o.participant_id = p.id) as unsealed_at
      from public.participants p
      left join public.contributions c on c.participant_id = p.id
      left join public.letters l on l.participant_id = p.id
      order by lower(p.first_name), lower(p.last_name)`,
  ]);
  return { privateKey, people, timezone: settings.timezone, ownerName: settings.owner_name };
});
