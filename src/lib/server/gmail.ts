import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";
import { ApiError } from "./http";

type Message = { to: string; name: string; subject: string; text: string; html: string; thread: { messageId?: string; inReplyTo?: string }; photo?: Buffer };

export const gmailReady = () => !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

export async function sendWithGmail({ name, thread, photo, ...message }: Message): Promise<void> {
  const auth = { user: env("GMAIL_USER"), pass: env("GMAIL_APP_PASSWORD").replace(/\s/g, "") };
  const smtp = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth, connectionTimeout: 15_000, socketTimeout: 20_000 });
  try {
    await smtp.sendMail({ from: { name, address: auth.user }, ...message, ...thread, references: thread.inReplyTo, attachments: photo && [{ filename: "photo.jpg", content: photo, cid: "photo" }] });
  } catch (e) {
    const code = (e as { code?: string }).code;
    console.error("Gmail refused an email:", code);
    throw new ApiError(502, "EMAIL_FAILED", code === "EAUTH"
      ? "Gmail refused the sign-in. Check GMAIL_USER and create a new app password."
      : "Gmail couldn't send the message. Please try again in a few minutes.");
  }
}
