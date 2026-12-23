import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import { formatDay } from "../dates";
import type { Settings } from "./db";
import { appUrl, env } from "./env";
import { gmailReady, sendWithGmail } from "./gmail";
import { ApiError } from "./http";

type Person = { first_name: string; email: string; language: "en" | "fr" };

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The deadline is an exclusive instant (midnight), so show the day it closes on. */
export const deadlineDay = (s: Settings, lang: "en" | "fr") => formatDay(new Date(s.deadline_at.getTime() - 1000), s.timezone, lang);

function render(template: string, person: Person, settings: Settings, link: string | null, html: boolean) {
  const values: Record<string, string> = {
    first_name: person.first_name,
    deadline: deadlineDay(settings, person.language),
    my_name: settings.owner_name,
  };
  const label = person.language === "fr" ? "Ouvrir ma page" : "Open my page";
  const safe = html ? escapeHtml(template) : template;
  return safe.replace(/\{\{(\w+)\}\}/g, (all, key: string) => {
    if (key === "link" && link) {
      return html
        ? `<br><a href="${link}" style="display:inline-block;margin:8px 0 14px;padding:14px 26px;background:#C22468;color:#FFFFFF;border-radius:999px;text-decoration:none;font-family:Arial,sans-serif;font-size:16px">${label}</a><br><a href="${link}" style="font-size:12px;color:#4C5D7D;word-break:break-all">${link}</a>`
        : link;
    }
    const value = values[key];
    return value === undefined ? all : html ? escapeHtml(value) : value;
  });
}

/** `byMessage`: the link went out by WhatsApp or SMS, so there is no email to reply to. */
type Invitation = { id: string; on: Date; byMessage: boolean };
type State = "empty" | "started" | "finished";
const threadOf = (i: Invitation): Thread => (i.byMessage ? {} : { inReplyTo: messageId(i.id) });
const replySubject = (person: Person, s: Settings, i: Invitation) =>
  `${i.byMessage ? "" : "Re: "}${render(person.language === "fr" ? s.email_subject_fr : s.email_subject_en, person, s, null, false)}`;
const SUMMER = {
  fr: "L’été est un bon moment pour ressortir les vieux albums : si tu tombes sur une photo de nous, elle a sa place dans le livre.",
  en: "Summer is a good time to dig out the old albums: if you come across a photograph of us, it belongs in the book.",
};

const messageId = (invitationId: string) => `<invitation-${invitationId}@the-people-who-made-me>`;

export async function sendInvitation(person: Person, settings: Settings, invitationId: string, link: string, as: "invitation" | "reminder" | "summer") {
  const fr = person.language === "fr";
  const subject = render(fr ? settings.email_subject_fr : settings.email_subject_en, person, settings, null, false);
  const invitation = fr ? settings.email_body_fr : settings.email_body_en;
  const nudge = fr
    ? `Bonjour {{first_name}},

Un petit rappel : ta page dans le livre de mes 30 ans est encore vide, et tu as jusqu’à la fin du {{deadline}} pour la remplir. Quelques lignes ou deux photos suffisent, et elles me feraient très plaisir.${as === "summer" ? `\n\n${SUMMER.fr}` : ""}

Ta page personnelle est ici :
{{link}}

Ce lien remplace le précédent. Quand tout est prêt, clique sur « J’ai fini ».

{{my_name}}`
    : `Hi {{first_name}},

A little reminder: your page in my 30th birthday book is still empty, and it stays open until the end of {{deadline}}. A few lines or a couple of photographs are plenty, and they’d mean a lot to me.${as === "summer" ? `\n\n${SUMMER.en}` : ""}

Your personal page is here:
{{link}}

This link replaces the earlier one. When you’re happy with it, press “I’ve finished”.

{{my_name}}`;
  await send(person, subject, as === "invitation" ? invitation : nudge, settings, link, { messageId: messageId(invitationId) });
}

/**
 * Carries no link: once someone has started, nobody can recreate their key.
 * Sent as a reply to the invitation, so the original link sits just above it.
 */
export async function sendReminder(person: Person, settings: Settings, invitation: Invitation, state: State, summer = false) {
  const fr = person.language === "fr";
  const day = formatDay(invitation.on, settings.timezone, person.language);
  const subject = replySubject(person, settings, invitation);
  const opening = fr
    ? state === "finished"
      ? "Merci encore d’avoir rempli ta page ! Tu n’as rien à faire. Si un autre souvenir te revient, tu peux encore tout modifier jusqu’à la fin du {{deadline}}."
      : state === "empty"
        ? "Un petit rappel : ta page dans le livre de mes 30 ans est encore vide, et tu as jusqu’à la fin du {{deadline}} pour la remplir. Quelques lignes ou deux photos suffisent, et elles me feraient très plaisir."
        : "Un petit rappel : ta page est commencée, mais pas encore terminée. Tu as jusqu’à la fin du {{deadline}} pour la compléter. Quand tout est prêt, clique sur « J’ai fini » à la dernière étape."
    : state === "finished"
      ? "Thank you again for filling in your page! There’s nothing you need to do. If another memory comes back to you, you can still change anything until the end of {{deadline}}."
      : state === "empty"
        ? "A little reminder: your page in my 30th birthday book is still empty, and it stays open until the end of {{deadline}}. A few lines or a couple of photographs are plenty, and they’d mean a lot to me."
        : "A little reminder: you’ve started your page, but it isn’t finished yet. You have until the end of {{deadline}} to complete it. When you’re happy with it, press “I’ve finished” on the last step.";
  const received = !invitation.byMessage ? "" : fr ? " par message" : " by message";
  const how = state === "empty"
    ? fr
      ? `Pour l’ouvrir, utilise le lien personnel que je t’ai envoyé${received} le ${day}. Si tu ne le retrouves pas, réponds à cet e-mail et je t’en enverrai un autre.`
      : `To open it, use the personal link I sent you${received} on ${day}. If you can’t find it, reply to this email and I’ll send you another.`
    : fr
    ? `Pour y revenir, va sur ${appUrl()} et entre ton e-mail, si tu utilises le même appareil. Sinon, ouvre le lien personnel reçu${received} le ${day}. Je ne peux pas te renvoyer ce lien, car il protège ce que tu as écrit. Si tu ne le retrouves pas, réponds à cet e-mail.`
    : `To come back, go to ${appUrl()} and enter your email, if you’re on the same device. Otherwise, open the personal link you received${received} on ${day}. I can’t send that link again, because it protects what you’ve written. If you can’t find it, reply to this email.`;
  await send(person, subject, `${fr ? "Bonjour" : "Hi"} {{first_name}},\n\n${opening}${summer ? `\n\n${SUMMER[person.language]}` : ""}\n\n${how}\n\n{{my_name}}`, settings, null, threadOf(invitation));
}

/** Weeks before the deadline, because the post is slow. The address stays on the site, not in the email. */
export async function sendLetterReminder(person: Person, settings: Settings, invitation: Invitation) {
  const fr = person.language === "fr";
  const day = formatDay(invitation.on, settings.timezone, person.language);
  const subject = replySubject(person, settings, invitation);
  const body = fr
    ? `Bonjour {{first_name}},

Tu m’as dit que tu aimerais m’envoyer une lettre manuscrite, et ça me touche beaucoup. La poste prend parfois quelques semaines : si tu peux la poster ces jours-ci, elle arrivera à temps pour le livre, avant la fin du {{deadline}}.

L’adresse est sur ta page, à l’étape « Lettre ». Pour y revenir, va sur ${appUrl()} et entre ton e-mail, si tu utilises le même appareil. Sinon, ouvre le lien personnel reçu le ${day}.

Si ta lettre est déjà partie, merci ! Indique simplement « Je l’ai envoyée » sur ta page. Et si tu as changé d’avis, aucun souci : tu peux aussi écrire en ligne.

{{my_name}}`
    : `Hi {{first_name}},

You told me you’d like to send a handwritten letter, and that means a lot to me. The post can take a few weeks, so if you can send it in the next few days, it will arrive in time for the book, before the end of {{deadline}}.

The address is on your page, on the “Letter” step. To come back, go to ${appUrl()} and enter your email, if you’re on the same device. Otherwise, open the personal link you received on ${day}.

If your letter is already on its way, thank you! Just choose “I have sent it” on your page. And if you’ve changed your mind, that’s fine: you can write online instead.

{{my_name}}`;
  await send(person, subject, body, settings, null, threadOf(invitation));
}

export const sendThanks = (person: Person, settings: Settings, subject: string, message: string, photo?: Buffer) =>
  send(person, render(subject, person, settings, null, false), message, settings, null, {}, photo);

export const sendStorageAlert = (email: string, percent: number, limitGb: number, settings: Settings) =>
  send({ first_name: settings.owner_name, email, language: "fr" }, `Le stockage de ton livre est rempli à ${percent} %`, `Bonjour {{first_name}},

Les photos et les messages vocaux occupent ${percent} % de l’espace disponible (${limitGb} Go). Une fois l’espace plein, les nouveaux envois risquent d’être refusés.

Pour l’agrandir :
1. Sur supabase.com, ouvre l’organisation du projet, puis « Billing », et passe à l’offre payante.
2. Dans Vercel, ajoute la variable STORAGE_LIMIT_GB avec le nouvel espace en Go, puis redéploie.

Tu pourras revenir à l’offre gratuite une fois tout téléchargé et l’espace libéré.

The People Who Made Me`, settings, null, {});

/** Ignored on a real (https) site, where writing private links to disk would defeat the secrecy. */
const outboxDir = () => (process.env.APP_URL?.startsWith("https://") ? undefined : process.env.EMAIL_OUTBOX_DIR);

export const emailReady = () => gmailReady() || !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) || !!outboxDir();

type Thread = { messageId?: string; inReplyTo?: string };

async function send(person: Person, subject: string, template: string, settings: Settings, link: string | null, thread: Thread, photo?: Buffer): Promise<void> {
  const text = render(template, person, settings, link, false);
  const html = `<div style="background:#E3F4FD;padding:32px 12px"><div style="max-width:560px;margin:auto;background:#FFFFFF;border-top:8px solid #F794B8;border-radius:16px;padding:36px 32px;color:#22304D;font-family:Arial,sans-serif;font-size:16px;line-height:1.6">${render(template, person, settings, link, true).replace(/\n/g, "<br>")}${photo ? '<img src="cid:photo" alt="" style="display:block;width:100%;height:auto;margin-top:28px">' : ""}</div></div>`;

  // For local development and tests only. The file contains private links.
  if (outboxDir()) {
    await mkdir(outboxDir()!, { recursive: true });
    await appendFile(`${outboxDir()}/outbox.jsonl`, JSON.stringify({ to: person.email, subject, text, html, ...thread, photoBytes: photo?.length }) + "\n");
    return;
  }
  if (gmailReady()) return sendWithGmail({ to: person.email, name: settings.owner_name, subject, text, html, thread, photo });
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new ApiError(503, "EMAIL_NOT_CONFIGURED", "Email isn't set up yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel, then redeploy.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: person.email, reply_to: process.env.EMAIL_REPLY_TO || undefined, subject, text, html, attachments: photo && [{ filename: "photo.jpg", content: photo.toString("base64"), content_id: "photo" }], headers: thread.inReplyTo ? { "In-Reply-To": thread.inReplyTo, References: thread.inReplyTo } : thread.messageId ? { "Message-ID": thread.messageId } : undefined }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Log the provider's reason, never the message itself: it holds a private link.
    const reason = await res.json().catch(() => ({}));
    console.error("Resend refused an email:", res.status, reason?.name, reason?.message);
    throw new ApiError(502, "EMAIL_FAILED", `The email service refused the message (${reason?.message ?? res.status}).`);
  }
}
