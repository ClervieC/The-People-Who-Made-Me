import "server-only";
import { deriveLink, newLinkSecret, sha256 } from "../crypto";
import { db, getSettings, getVault } from "./db";
import { sendInvitation, sendReminder } from "./email";
import { appUrl } from "./env";
import { ApiError } from "./http";
import type { Participant } from "./session";

/**
 * Sends a first invitation, a fresh link, or (once someone has started) a
 * reminder without a link. The secret exists only while the email is sent:
 * just a hash of its login half is stored.
 */
export async function invite(participantId: string): Promise<"invited" | "reminded"> {
  const settings = await getSettings();
  if (settings.deadline_passed) throw new ApiError(423, "DEADLINE_PASSED", "The deadline has passed.");
  if (!(await getVault())) throw new ApiError(409, "NO_VAULT", "Your keeper needs to create the vault before invitations can go out.");

  const [person] = await db()<Participant[]>`select * from public.participants where id = ${participantId}`;
  if (!person) throw new ApiError(404, "NOT_FOUND", "This participant no longer exists.");

  const [started] = await db()`select 1 from public.contributions where participant_id = ${participantId}`;
  if (started) {
    const [active] = await db()<{ created_at: Date }[]>`
      select created_at from public.invitations where participant_id = ${participantId} and revoked_at is null
      order by created_at desc limit 1`;
    await sendReminder(person, settings, active.created_at);
    await db()`update public.participants set reminded_at = now() where id = ${participantId}`;
    return "reminded";
  }

  const secret = newLinkSecret();
  const { auth } = await deriveLink(secret);
  const [fresh] = await db()<{ id: string }[]>`
    insert into public.invitations (participant_id, auth_hash) values (${participantId}, ${await sha256(auth)}) returning id`;
  try {
    await sendInvitation(person, settings, `${appUrl()}/i#${secret}`);
  } catch (e) {
    await db()`delete from public.invitations where id = ${fresh.id}`;
    throw e;
  }
  await db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${participantId} for update`;
    await tx`update public.invitations set sent_at = now() where id = ${fresh.id}`;
    // If they started with the previous link while this was sending, that link must keep working.
    const [begun] = await tx`select 1 from public.contributions where participant_id = ${participantId}`;
    if (begun) await tx`update public.invitations set revoked_at = now() where id = ${fresh.id}`;
    else await tx`update public.invitations set revoked_at = now() where participant_id = ${participantId} and id <> ${fresh.id} and revoked_at is null`;
  });
  return "invited";
}
