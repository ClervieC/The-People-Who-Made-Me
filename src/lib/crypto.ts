/**
 * End-to-end encryption, using only the Web Crypto API (browser and Node).
 *
 *   personal link secret ──HKDF──▶ login token (sent to the server, stored hashed)
 *                        └─HKDF──▶ wrap key    (never leaves the browser)
 *
 *   content key (random AES-256, one per participant)
 *     ├─ encrypts the answers and photographs
 *     ├─ stored locked with the wrap key, so the participant can come back
 *     └─ stored sealed to the vault's public key, for the reveal
 */
export type Bytes = Uint8Array<ArrayBuffer>;

const te = new TextEncoder();
const td = new TextDecoder();
const subtle = globalThis.crypto?.subtle;
const EC = { name: "ECDH", namedCurve: "P-256" } as const;

export function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64(text: string): Bytes {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export const randomBytes = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

export async function sha256(text: string): Promise<string> {
  return toB64(new Uint8Array(await subtle.digest("SHA-256", te.encode(text))));
}

async function hkdf(input: BufferSource, info: string, salt: Bytes = new Uint8Array(0)): Promise<Bytes> {
  const key = await subtle.importKey("raw", input, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(
    await subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: te.encode(info) }, key, 256),
  );
}

export const importAes = (raw: Bytes) => subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);

/** `context` is authenticated, so a ciphertext can't be moved to another person or slot. */
export async function encrypt(key: CryptoKey, data: BufferSource, context: string): Promise<Bytes> {
  const iv = randomBytes(12);
  const ct = await subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(context) }, key, data);
  const out = new Uint8Array(12 + ct.byteLength);
  out.set(iv);
  out.set(new Uint8Array(ct), 12);
  return out;
}

export async function decrypt(key: CryptoKey, data: Bytes, context: string): Promise<Bytes> {
  return new Uint8Array(
    await subtle.decrypt(
      { name: "AES-GCM", iv: data.subarray(0, 12), additionalData: te.encode(context) },
      key,
      data.subarray(12),
    ),
  );
}

// --- Personal links -------------------------------------------------------

export const newLinkSecret = () => toB64(randomBytes(32));

export async function deriveLink(secret: string): Promise<{ auth: string; wrapKey: CryptoKey }> {
  const raw = fromB64(secret);
  if (raw.length !== 32) throw new Error("Malformed link");
  return {
    auth: toB64(await hkdf(raw, "tpwmm/link/auth")),
    wrapKey: await importAes(await hkdf(raw, "tpwmm/link/wrap")),
  };
}

export const wrapContentKey = async (wrapKey: CryptoKey, contentKey: Bytes, participantId: string) =>
  toB64(await encrypt(wrapKey, contentKey, `wrap:${participantId}`));

export const unwrapContentKey = (wrapKey: CryptoKey, wrapped: string, participantId: string) =>
  decrypt(wrapKey, fromB64(wrapped), `wrap:${participantId}`);

// --- The vault (sealed boxes) ---------------------------------------------

export async function generateVaultKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = await subtle.generateKey(EC, true, ["deriveBits"]);
  return {
    publicKey: toB64(new Uint8Array(await subtle.exportKey("spki", pair.publicKey))),
    privateKey: toB64(new Uint8Array(await subtle.exportKey("pkcs8", pair.privateKey))),
  };
}

async function sealKey(shared: ArrayBuffer, ephemeral: Bytes, context: string) {
  return importAes(await hkdf(shared, `tpwmm/seal/${context}`, ephemeral));
}

/** Anyone can seal with the public key; only the private key can open. */
export async function seal(publicKey: string, data: Bytes, context: string): Promise<string> {
  const recipient = await subtle.importKey("spki", fromB64(publicKey), EC, false, []);
  const eph = await subtle.generateKey(EC, true, ["deriveBits"]);
  const ephRaw = new Uint8Array(await subtle.exportKey("raw", eph.publicKey));
  const shared = await subtle.deriveBits({ name: "ECDH", public: recipient }, eph.privateKey, 256);
  const box = await encrypt(await sealKey(shared, ephRaw, context), data, context);
  const out = new Uint8Array(ephRaw.length + box.length);
  out.set(ephRaw);
  out.set(box, ephRaw.length);
  return toB64(out);
}

export async function unseal(privateKey: string, sealed: string, context: string): Promise<Bytes> {
  const bytes = fromB64(sealed);
  const ephRaw = bytes.slice(0, 65);
  const priv = await subtle.importKey("pkcs8", fromB64(privateKey), EC, false, ["deriveBits"]);
  const eph = await subtle.importKey("raw", ephRaw, EC, false, []);
  const shared = await subtle.deriveBits({ name: "ECDH", public: eph }, priv, 256);
  return decrypt(await sealKey(shared, ephRaw, context), bytes.slice(65), context);
}

export async function keysMatch(publicKey: string, privateKey: string): Promise<boolean> {
  try {
    const probe = randomBytes(16);
    return toB64(await unseal(privateKey, await seal(publicKey, probe, "probe"), "probe")) === toB64(probe);
  } catch {
    return false;
  }
}

// --- Contribution documents -----------------------------------------------

/** Padded to 8 KB steps so the stored size doesn't give away how much someone wrote. */
const STEP = 8192;

export async function encryptJson(key: CryptoKey, value: unknown, context: string): Promise<string> {
  const json = te.encode(JSON.stringify(value));
  const padded = new Uint8Array(Math.ceil((json.length + 4) / STEP) * STEP);
  new DataView(padded.buffer).setUint32(0, json.length);
  padded.set(json, 4);
  return toB64(await encrypt(key, padded, context));
}

export async function decryptJson<T>(key: CryptoKey, ciphertext: string, context: string): Promise<T> {
  const padded = await decrypt(key, fromB64(ciphertext), context);
  const length = new DataView(padded.buffer, padded.byteOffset).getUint32(0);
  return JSON.parse(td.decode(padded.subarray(4, 4 + length))) as T;
}

export const ctx = {
  answers: (participantId: string) => `answers:${participantId}`,
  contentKey: (participantId: string) => `content-key:${participantId}`,
  photo: (participantId: string, photoId: string, size: "full" | "thumb") =>
    `photo:${participantId}:${photoId}:${size}`,
  voice: (participantId: string, voiceId: string) => `voice:${participantId}:${voiceId}`,
};
