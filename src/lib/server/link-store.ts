import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "./env";

/**
 * Keeps link secrets so that an email address is enough to open a page.
 * The key comes from SESSION_SECRET: if that changes, people need their link once more.
 */
const key = () => Buffer.from(hkdfSync("sha256", env("SESSION_SECRET"), "", "tpwmm/link-store", 32));

export function sealSecret(secret: string, authHash: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(authHash));
  return Buffer.concat([iv, c.update(secret, "utf8"), c.final(), c.getAuthTag()]).toString("base64url");
}

export function openSecret(sealed: string, authHash: string): string | null {
  try {
    const raw = Buffer.from(sealed, "base64url"), d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
    d.setAAD(Buffer.from(authHash));
    d.setAuthTag(raw.subarray(-16));
    return Buffer.concat([d.update(raw.subarray(12, -16)), d.final()]).toString("utf8");
  } catch { return null; }
}
