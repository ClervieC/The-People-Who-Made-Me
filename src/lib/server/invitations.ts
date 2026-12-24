import "server-only";
import { deriveLink, newLinkSecret, sha256 } from "../crypto";
import { type Settings, db, getSettings, getVault } from "./db";
import { deadlineDay, sendInvitation, sendReminder } from "./email";
import { appUrl } from "./env";
import { ApiError } from "./http";
import { sealSecret } from "./link-store";
import type { Participant } from "./session";

/**
 * Sends a first invitation, a fresh link, or (once someone has started) a
 * reminder without a link. The database holds a hash of the login half, and the
 * secret itself encrypted with the app’s key so that an email can open the page.
 */
export async function invite(participantId: string): Promise<"invited" | "reminded"> {
  const { person, settings } = await invitee(participantId);
  if (!hasEmail(person)) throw new ApiError(409, "NO_EMAIL", "There’s no email for this person yet. Invite them by WhatsApp or SMS.");

  const [started] = await db()`select submitted_at from public.contributions where participant_id = ${participantId}`;
  if (started) {
    const [active] = await db()<{ id: string; created_at: Date; by_message: boolean }[]>`
      select id, created_at, by_message from public.invitations where participant_id = ${participantId} and revoked_at is null
      order by created_at desc limit 1`;
    await sendReminder(person, settings, { id: active.id, on: active.created_at, byMessage: active.by_message }, started.submitted_at ? "finished" : "started");
    await db()`update public.participants set reminded_at = now() where id = ${participantId}`;
    return "reminded";
  }
  await inviteFresh(person, settings, "invitation");
  return "invited";
}

/** A new link by email for someone who hasn't written anything. It replaces any earlier one. */
export const inviteFresh = (person: Participant & { email: string }, settings: Settings, as: "invitation" | "reminder" | "summer") =>
  freshLink(person.id, false, (id, link) => sendInvitation(person, settings, id, link, as));

/** The same, as a text the owner sends from her own phone. The text itself isn’t stored. */
export async function messageInvitation(participantId: string): Promise<string> {
  const { person, settings } = await invitee(participantId);
  const url = await freshLink(participantId, true);
  if (!url) throw new ApiError(409, "HAS_CONTENT", "They’ve already started writing, so their first link is the only one that opens their page.");
  const day = deadlineDay(settings, person.language);
  return person.language === "fr"
    ? `Coucou ${person.first_name} ! Pour mes 30 ans, je prépare un livre avec les gens qui comptent pour moi, et j’aimerais beaucoup que tu en fasses partie. Un souvenir, un petit mot, quelques photos : ce que tu veux, jusqu’au ${day}. Promis, je ne lis rien avant la découverte !\n\nTa page personnelle est ici, le lien est rien que pour toi :\n${url}\n\nPour y revenir plus tard, ton adresse e-mail suffira.\n\n${settings.owner_name}`
    : `Hi ${person.first_name}! For my 30th birthday I’m making a book with the people who matter to me, and I’d love you to be in it. A memory, a few words, some photographs: whatever you like, until ${day}. I promise not to read any of it before the reveal!\n\nYour personal page is here, and the link is just for you:\n${url}\n\nTo come back later, your email address will be enough.\n\n${settings.owner_name}`;
}

export const hasEmail = (p: Participant): p is Participant & { email: string } => !!p.email;

async function invitee(participantId: string) {
  const settings = await getSettings();
  if (settings.deadline_passed) throw new ApiError(423, "DEADLINE_PASSED", "The deadline has passed.");
  if (!(await getVault())) throw new ApiError(409, "NO_VAULT", "Create the vault in Settings before sending invitations.");
  const [person] = await db()<Participant[]>`select * from public.participants where id = ${participantId}`;
  if (!person) throw new ApiError(404, "NOT_FOUND", "This participant no longer exists.");
  return { person, settings };
}

/** Returns the link, or null if they had already started: their existing link then stays the only one. */
async function freshLink(participantId: string, byMessage: boolean, deliver?: (invitationId: string, link: string) => Promise<void>) {
  const secret = newLinkSecret();
  const link = `${appUrl()}/i#${secret}`;
  const hash = await sha256((await deriveLink(secret)).auth);
  const [fresh] = await db()<{ id: string }[]>`
    insert into public.invitations (participant_id, auth_hash, sealed_secret, by_message) values (${participantId}, ${hash}, ${sealSecret(secret, hash)}, ${byMessage}) returning id`;
  try {
    await deliver?.(fresh.id, link);
  } catch (e) {
    await db()`delete from public.invitations where id = ${fresh.id}`;
    throw e;
  }
  return db().begin(async (tx) => {
    await tx`select 1 from public.participants where id = ${participantId} for update`;
    await tx`update public.invitations set sent_at = now() where id = ${fresh.id}`;
    // If they started with the previous link while this was sending, that link must keep working.
    const [begun] = await tx`select 1 from public.contributions where participant_id = ${participantId}`;
    if (begun) await tx`update public.invitations set revoked_at = now() where id = ${fresh.id}`;
    else await tx`update public.invitations set revoked_at = now() where participant_id = ${participantId} and id <> ${fresh.id} and revoked_at is null`;
    return begun ? null : link;
  });
}
