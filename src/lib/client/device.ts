import { type Bytes, decrypt, encrypt, fromB64, importAes, sha256, toB64 } from "../crypto";

/**
 * Lets someone return to their page on the same device with just their email.
 * The link secret stays in this browser, scrambled with the email so that it
 * isn't readable at a glance. It is never sent anywhere.
 */
const KEY = "tpwmm-pages";
const clean = (email: string) => email.trim().toLowerCase();
const read = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
};
const slot = (email: string) => sha256(`page:${clean(email)}`);
const keyFor = async (email: string) => importAes(fromB64(await sha256(`key:${clean(email)}`)));

export async function rememberPage(email: string, secret: string) {
  const box = toB64(await encrypt(await keyFor(email), fromB64(secret), "page"));
  localStorage.setItem(KEY, JSON.stringify({ ...read(), [await slot(email)]: box }));
}

export async function findPage(email: string): Promise<string | null> {
  const box = read()[await slot(email)];
  if (!box) return null;
  return decrypt(await keyFor(email), fromB64(box) as Bytes, "page").then(toB64, () => null);
}

export async function forgetPage(email: string) {
  const pages = read();
  delete pages[await slot(email)];
  localStorage.setItem(KEY, JSON.stringify(pages));
}
