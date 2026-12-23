import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import { formatDay } from "../dates";
import type { Settings } from "./db";
import { env } from "./env";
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

export async function sendInvitation(person: Person, settings: Settings, link: string) {
  const fr = person.language === "fr";
  return send(
    person,
    render(fr ? settings.email_subject_fr : settings.email_subject_en, person, settings, null, false),
    fr ? settings.email_body_fr : settings.email_body_en,
    settings,
    link,
  );
}

/** Carries no link: once someone has started, nobody can recreate their key. */
export async function sendReminder(person: Person, settings: Settings, invitedOn: Date) {
  const day = formatDay(invitedOn, settings.timezone, person.language);
  if (person.language === "fr") {
    return send(person, "Ta page de souvenirs t’attend", `Bonjour {{first_name}},

Un petit mot pour te dire que ta page est toujours là, avec tout ce que tu y as déjà enregistré. Tu peux la compléter ou la modifier jusqu’à la fin du {{deadline}}.

Pour y revenir, ouvre le lien personnel dans l’invitation envoyée le ${day}. Pour protéger tes mots, ce lien ne peut pas être renvoyé. Si tu ne le retrouves pas, réponds simplement à cet e-mail.

{{my_name}}`, settings, null);
  }
  return send(person, "Your memory page is waiting for you", `Hi {{first_name}},

Just a note to say your page is still there, with everything you’ve saved so far. You can add to it or change it until the end of {{deadline}}.

To come back, open the personal link in the invitation sent on ${day}. To protect what you’ve written, that link can’t be sent again. If you can’t find it, simply reply to this email.

{{my_name}}`, settings, null);
}

/** Ignored on a real (https) site, where writing private links to disk would defeat the secrecy. */
const outboxDir = () => (process.env.APP_URL?.startsWith("https://") ? undefined : process.env.EMAIL_OUTBOX_DIR);

export const emailReady = () => gmailReady() || !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) || !!outboxDir();

async function send(person: Person, subject: string, template: string, settings: Settings, link: string | null): Promise<void> {
  const text = render(template, person, settings, link, false);
  const html = `<div style="background:#EDE2D0;padding:32px 12px"><div style="max-width:560px;margin:auto;background:#FBF7F0;padding:36px 32px;color:#38332F;font-family:Georgia,serif;font-size:17px;line-height:1.6">${render(template, person, settings, link, true).replace(/\n/g, "<br>")}</div></div>`;

  // For local development and tests only. The file contains private links.
  if (outboxDir()) {
    await mkdir(outboxDir()!, { recursive: true });
    await appendFile(`${outboxDir()}/outbox.jsonl`, JSON.stringify({ to: person.email, subject, text, html }) + "\n");
    return;
  }
  if (gmailReady()) return sendWithGmail({ to: person.email, name: settings.owner_name, subject, text, html });
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new ApiError(503, "EMAIL_NOT_CONFIGURED", "Email isn't set up yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel, then redeploy.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: person.email, reply_to: process.env.EMAIL_REPLY_TO || undefined, subject, text, html }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Log the provider's reason, never the message itself: it holds a private link.
    const reason = await res.json().catch(() => ({}));
    console.error("Resend refused an email:", res.status, reason?.name, reason?.message);
    throw new ApiError(502, "EMAIL_FAILED", `The email service refused the message (${reason?.message ?? res.status}).`);
  }
}
