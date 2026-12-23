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
        ? `<br><a href="${link}" style="display:inline-block;margin:8px 0 14px;padding:14px 26px;background:#38332F;color:#F8F3EA;text-decoration:none;font-family:Arial,sans-serif;font-size:16px">${label}</a><br><a href="${link}" style="font-size:12px;color:#6B5140;word-break:break-all">${link}</a>`
        : link;
    }
    const value = values[key];
    return value === undefined ? all : html ? escapeHtml(value) : value;
  });
}

const messageId = (invitationId: string) => `<invitation-${invitationId}@the-people-who-made-me>`;

export async function sendInvitation(person: Person, settings: Settings, invitationId: string, link: string, as: "invitation" | "reminder") {
  const fr = person.language === "fr";
  const subject = render(fr ? settings.email_subject_fr : settings.email_subject_en, person, settings, null, false);
  const invitation = fr ? settings.email_body_fr : settings.email_body_en;
  const nudge = fr
    ? `Bonjour {{first_name}},

Un petit rappel : ta page dans le livre de mes 30 ans est encore vide, et tu as jusqu’à la fin du {{deadline}} pour la remplir. Quelques lignes ou deux photos suffisent, et elles me feraient très plaisir.

Ta page personnelle est ici :
{{link}}

Ce lien remplace le précédent. Quand tout est prêt, clique sur « J’ai fini ».

{{my_name}}`
    : `Hi {{first_name}},

A little reminder: your page in my 30th birthday book is still empty, and it stays open until the end of {{deadline}}. A few lines or a couple of photographs are plenty, and they’d mean a lot to me.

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
export async function sendReminder(person: Person, settings: Settings, invitation: { id: string; on: Date }, finished: boolean) {
  const fr = person.language === "fr";
  const day = formatDay(invitation.on, settings.timezone, person.language);
  const subject = `Re: ${render(fr ? settings.email_subject_fr : settings.email_subject_en, person, settings, null, false)}`;
  const opening = fr
    ? finished
      ? "Merci encore d’avoir rempli ta page ! Tu n’as rien à faire. Si un autre souvenir te revient, tu peux encore tout modifier jusqu’à la fin du {{deadline}}."
      : "Un petit rappel : ta page est commencée, mais pas encore terminée. Tu as jusqu’à la fin du {{deadline}} pour la compléter. Quand tout est prêt, clique sur « J’ai fini » à la dernière étape."
    : finished
      ? "Thank you again for filling in your page! There’s nothing you need to do. If another memory comes back to you, you can still change anything until the end of {{deadline}}."
      : "A little reminder: you’ve started your page, but it isn’t finished yet. You have until the end of {{deadline}} to complete it. When you’re happy with it, press “I’ve finished” on the last step.";
  const how = fr
    ? `Pour y revenir, va sur ${appUrl()} et entre ton e-mail, si tu utilises le même appareil. Sinon, ouvre le lien personnel reçu le ${day}. Je ne peux pas te renvoyer ce lien, car il protège ce que tu as écrit. Si tu ne le retrouves pas, réponds à cet e-mail.`
    : `To come back, go to ${appUrl()} and enter your email, if you’re on the same device. Otherwise, open the personal link you received on ${day}. I can’t send that link again, because it protects what you’ve written. If you can’t find it, reply to this email.`;
  await send(person, subject, `${fr ? "Bonjour" : "Hi"} {{first_name}},\n\n${opening}\n\n${how}\n\n{{my_name}}`, settings, null, { inReplyTo: messageId(invitation.id) });
}

/** Ignored on a real (https) site, where writing private links to disk would defeat the secrecy. */
const outboxDir = () => (process.env.APP_URL?.startsWith("https://") ? undefined : process.env.EMAIL_OUTBOX_DIR);

export const emailReady = () => gmailReady() || !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) || !!outboxDir();

type Thread = { messageId?: string; inReplyTo?: string };

async function send(person: Person, subject: string, template: string, settings: Settings, link: string | null, thread: Thread): Promise<void> {
  const text = render(template, person, settings, link, false);
  const html = `<div style="background:#EDE2D0;padding:32px 12px"><div style="max-width:560px;margin:auto;background:#FBF7F0;padding:36px 32px;color:#38332F;font-family:Georgia,serif;font-size:17px;line-height:1.6">${render(template, person, settings, link, true).replace(/\n/g, "<br>")}</div></div>`;

  // For local development and tests only. The file contains private links.
  if (outboxDir()) {
    await mkdir(outboxDir()!, { recursive: true });
    await appendFile(`${outboxDir()}/outbox.jsonl`, JSON.stringify({ to: person.email, subject, text, html, ...thread }) + "\n");
    return;
  }
  if (gmailReady()) return sendWithGmail({ to: person.email, name: settings.owner_name, subject, text, html, thread });
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new ApiError(503, "EMAIL_NOT_CONFIGURED", "Email isn't set up yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel, then redeploy.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: person.email, reply_to: process.env.EMAIL_REPLY_TO || undefined, subject, text, html, headers: thread.inReplyTo ? { "In-Reply-To": thread.inReplyTo, References: thread.inReplyTo } : thread.messageId ? { "Message-ID": thread.messageId } : undefined }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Log the provider's reason, never the message itself: it holds a private link.
    const reason = await res.json().catch(() => ({}));
    console.error("Resend refused an email:", res.status, reason?.name, reason?.message);
    throw new ApiError(502, "EMAIL_FAILED", `The email service refused the message (${reason?.message ?? res.status}).`);
  }
}
