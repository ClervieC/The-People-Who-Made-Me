import { type Bytes, decrypt, fromB64, importAes, sha256 } from "../crypto";

/**
 * Pages opened before email login were remembered in this browser, scrambled with
 * the email. Still read, so those people get in without their link; no longer written.
 */
const KEY = "tpwmm-pages";
const clean = (email: string) => email.trim().toLowerCase();
const read = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
};
const slot = (email: string) => sha256(`page:${clean(email)}`);
const keyFor = async (email: string) => importAes(fromB64(await sha256(`key:${clean(email)}`)));

export async function findPage(email: string): Promise<Bytes | null> {
  const box = read()[await slot(email)];
  if (!box) return null;
  return decrypt(await keyFor(email), fromB64(box) as Bytes, "page").catch(() => null);
}

export async function forgetPage(email: string) {
  const pages = read();
  delete pages[await slot(email)];
  localStorage.setItem(KEY, JSON.stringify(pages));
}
