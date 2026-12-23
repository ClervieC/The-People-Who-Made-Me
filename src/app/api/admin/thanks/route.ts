import { z } from "zod";
import { db, getSettings } from "@/lib/server/db";
import { sendThanks } from "@/lib/server/email";
import { hasEmail } from "@/lib/server/invitations";
import { ApiError, b64, body, route } from "@/lib/server/http";
import type { Participant } from "@/lib/server/session";
import { requireAdmin } from "@/lib/server/supabase";

async function afterReveal() {
  const admin = await requireAdmin();
  const settings = await getSettings();
  if (!settings.reveal_passed) throw new ApiError(403, "NOT_REVEALED", "You can send the thank-you once the memories are open.");
  return { admin, settings };
}

/** Everyone who took part, on the site or by post. */
export const GET = route(async () => {
  await afterReveal();
  return {
    people: await db()`
      select p.id, p.first_name, p.last_name, p.language, t.sent_at
      from public.participants p
      left join public.contributions c on c.participant_id = p.id
      left join public.letters l on l.participant_id = p.id
      left join public.thanks_deliveries t on t.participant_id = p.id
      where p.email is not null and (c.participant_id is not null or l.delivered_at is not null or l.status = 'sent')
      order by lower(p.first_name), lower(p.last_name)`,
  };
});

const Thanks = z.object({
  /** Left out for a test, which goes to the administrator. */
  id: z.uuid().optional(),
  language: z.enum(["en", "fr"]),
  subject: z.string().trim().min(1, "can't be empty").max(200),
  message: z.string().trim().min(1, "can't be empty").max(20_000),
  photo: b64(3_000_000).optional(),
});

export const POST = route(async (req) => {
  const { admin, settings } = await afterReveal();
  const { id, language, subject, message, photo } = await body(req, Thanks);
  const image = photo ? Buffer.from(photo, "base64url") : undefined;
  if (image && !(image[0] === 0xff && image[1] === 0xd8)) throw new ApiError(400, "INVALID", "The photograph must be a JPEG.");

  if (!id) {
    if (!admin.email) throw new ApiError(400, "INVALID", "Your account has no email address.");
    await sendThanks({ first_name: settings.owner_name, email: admin.email, language }, settings, subject, message, image);
    return { sent: true, to: admin.email };
  }
  const [person] = await db()<Participant[]>`select * from public.participants where id = ${id}`;
  if (!person) throw new ApiError(404, "NOT_FOUND", "This participant no longer exists.");
  if (!hasEmail(person)) throw new ApiError(409, "NO_EMAIL", "There’s no email for this person.");
  // Claimed first, so a double click or a second tab can't email anyone twice.
  const claimed = await db()`insert into public.thanks_deliveries (participant_id) values (${id}) on conflict do nothing returning 1`;
  if (!claimed.length) return { sent: false };
  try {
    await sendThanks(person, settings, subject, message, image);
  } catch (e) {
    await db()`delete from public.thanks_deliveries where participant_id = ${id}`;
    throw e;
  }
  return { sent: true };
});
