import { z } from "zod";
import { db, getSettings, getVault } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { requireParticipant } from "@/lib/server/session";
import { downloadUrls, voiceUrl } from "@/lib/server/supabase";

export const GET = route(async () => {
  const me = await requireParticipant();
  const [settings, vault, [contribution], photos, [letter], [voice], [poll], [unkept]] = await Promise.all([
    getSettings(),
    getVault(),
    db()`select ciphertext, wrapped_key, version, submitted_at from public.contributions where participant_id = ${me.id}`,
    db()<{ id: string }[]>`select id from public.photos where participant_id = ${me.id} and uploaded_at is not null order by uploaded_at`,
    db()`select choice, status, delivered_at from public.letters where participant_id = ${me.id}`,
    db()<{ id: string }[]>`select id from public.recordings where participant_id = ${me.id} and uploaded_at is not null`,
    db()`select choice, ideas, answered_at is not null as sent from public.party_poll where participant_id = ${me.id} and asked`,
    db()`select 1 from public.invitations where participant_id = ${me.id} and revoked_at is null and sealed_secret is null limit 1`,
  ]);
  if (!vault) throw new ApiError(409, "NO_VAULT", "The vault isn't ready yet.");
  const ids = photos.map((p) => p.id);
  return {
    participant: me,
    /** The server doesn't know this link yet, so their email alone wouldn't open the page. */
    keepLink: !!unkept,
    ownerName: settings.owner_name,
    deadline: settings.deadline_at,
    revealAt: settings.reveal_at,
    timezone: settings.timezone,
    locked: settings.deadline_passed,
    revealed: settings.reveal_passed,
    publicKey: vault.public_key,
    contribution: contribution ?? null,
    photos: ids,
    thumbs: await downloadUrls(me.id, ids, "thumb"),
    voice: voice ? { id: voice.id, url: await voiceUrl(me.id, voice.id) } : null,
    letter: { choice: letter?.choice ?? null, status: letter?.status ?? null },
    poll: poll ?? null,
    /** Marked by the owner when the envelope reaches her. */
    letterReceivedAt: letter?.delivered_at ?? null,
  };
});

const Save = z.object({
  ciphertext: b64(4_000_000),
  version: z.number().int().min(0),
  keys: z.object({ wrapped: b64(200), sealed: b64(400), vault: b64(200) }).optional(),
});

export const PUT = route(async (req) => {
  const me = await requireParticipant();
  const input = await body(req, Save);
  return db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${me.id} for update`;
    const [current] = await tx`select version from public.contributions where participant_id = ${me.id}`;
    if ((current?.version ?? 0) !== input.version) {
      throw new ApiError(409, "CHANGED_ELSEWHERE", "This page was changed in another tab or on another device.");
    }
    if (!current) {
      if (!input.keys) throw new ApiError(400, "INVALID", "Missing keys.");
      // A page opened before the vault was replaced would seal to a key nobody holds any more.
      const [vault] = await tx`select public_key from public.vault for share`;
      if (vault?.public_key !== input.keys.vault) {
        throw new ApiError(409, "CHANGED_ELSEWHERE", "The vault was replaced. Please reload the page.");
      }
      await tx`insert into public.contributions (participant_id, ciphertext, wrapped_key, sealed_key)
        values (${me.id}, ${input.ciphertext}, ${input.keys.wrapped}, ${input.keys.sealed})`;
      return { version: 1 };
    }
    const [row] = await tx`update public.contributions
      set ciphertext = ${input.ciphertext}, version = version + 1, updated_at = now()
      where participant_id = ${me.id} returning version`;
    return { version: row.version };
  });
});
