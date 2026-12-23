import { z } from "zod";
import { db, getSettings, getVault } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { sha256 } from "@/lib/crypto";
import { requireAdmin } from "@/lib/server/supabase";

export const GET = route(async () => {
  await requireAdmin();
  const [s, vault, reminders] = await Promise.all([
    getSettings(),
    getVault(),
    db()`select send_on::text as day, audience, (select count(*)::int from public.reminder_deliveries d where d.send_on = r.send_on) as sent
      from public.reminders r order by send_on`,
  ]);
  return {
    reminders,
    settings: {
      owner_name: s.owner_name, timezone: s.timezone, deadline_at: s.deadline_at, reveal_at: s.reveal_at,
      email_subject_en: s.email_subject_en, email_body_en: s.email_body_en,
      email_subject_fr: s.email_subject_fr, email_body_fr: s.email_body_fr,
    },
    vault: vault && {
      unlockAt: vault.unlock_at, createdAt: vault.created_at,
      fingerprint: (await sha256(vault.public_key)).slice(0, 12), released: !!vault.released_key,
    },
  };
});

const text = (max: number) => z.string().trim().min(1, "can't be empty").max(max);
const withLink = text(10_000).refine((v) => v.includes("{{link}}"), "must contain {{link}}");
const Update = z.object({
  owner_name: text(100),
  timezone: z.string().refine((tz) => {
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
  }, "unknown timezone"),
  deadline_at: z.iso.datetime(),
  reveal_at: z.iso.datetime(),
  email_subject_en: text(200), email_body_en: withLink,
  email_subject_fr: text(200), email_body_fr: withLink,
});

export const PUT = route(async (req) => {
  await requireAdmin();
  const s = await body(req, Update);
  if (s.reveal_at < s.deadline_at) throw new ApiError(400, "INVALID", "The reveal can't come before the deadline.");
  await db()`update public.settings set ${db()(s)}`;
});
