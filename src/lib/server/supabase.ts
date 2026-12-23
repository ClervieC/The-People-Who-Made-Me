import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { db } from "./db";
import { env } from "./env";
import { ApiError } from "./http";

/** Signs the administrator in with their own cookies and the public key. */
export async function authClient() {
  const store = await cookies();
  return createServerClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, { ...options, httpOnly: true, secure: env("APP_URL").startsWith("https://") }));
        } catch {
          // Server components can't set cookies; src/proxy.ts refreshes them.
        }
      },
    },
  });
}

export async function getAdmin(): Promise<{ id: string; email?: string } | null> {
  const { data } = await (await authClient()).auth.getUser();
  if (!data.user) return null;
  const [row] = await db()`select 1 from public.admin_users where user_id = ${data.user.id}`;
  return row ? { id: data.user.id, email: data.user.email } : null;
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) throw new ApiError(401, "NOT_ADMIN", "Please sign in again.");
  return admin;
}

const storage = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("photographs");

/** Browsers reach storage through the public address; the server may use an internal one. */
const publicUrl = (url: string) =>
  process.env.SUPABASE_PUBLIC_URL ? url.replace(new URL(env("SUPABASE_URL")).origin, new URL(process.env.SUPABASE_PUBLIC_URL).origin) : url;

export type PhotoSize = "full" | "thumb";
const SIZES: PhotoSize[] = ["full", "thumb"];
const path = (participantId: string, photoId: string, size: PhotoSize) => `${participantId}/${photoId}/${size}`;

export async function uploadUrls(participantId: string, photoId: string) {
  const urls = await Promise.all(
    SIZES.map(async (size) => {
      const { data, error } = await storage().createSignedUploadUrl(path(participantId, photoId, size));
      if (error) throw error;
      return publicUrl(data.signedUrl);
    }),
  );
  return { full: urls[0], thumb: urls[1] };
}

export async function photoStored(participantId: string, photoId: string) {
  const found = await Promise.all(SIZES.map((s) => storage().info(path(participantId, photoId, s))));
  return found.every((r) => !r.error);
}

export async function downloadUrls(participantId: string, photoIds: string[], size: PhotoSize) {
  if (!photoIds.length) return {} as Record<string, string>;
  const { data, error } = await storage().createSignedUrls(photoIds.map((id) => path(participantId, id, size)), 3600);
  if (error) throw error;
  return Object.fromEntries(photoIds.map((id, i) => [id, publicUrl(data[i].signedUrl ?? "")]));
}

const voicePath = (participantId: string, id: string) => `${participantId}/${id}/voice`;

export async function voiceUploadUrl(participantId: string, id: string) {
  const { data, error } = await storage().createSignedUploadUrl(voicePath(participantId, id));
  if (error) throw error;
  return publicUrl(data.signedUrl);
}

export const voiceStored = async (participantId: string, id: string) => !(await storage().info(voicePath(participantId, id))).error;

export async function voiceUrl(participantId: string, id: string) {
  const { data, error } = await storage().createSignedUrl(voicePath(participantId, id), 3600);
  if (error) throw error;
  return publicUrl(data.signedUrl);
}

export async function removeVoices(participantId: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await storage().remove(ids.map((id) => voicePath(participantId, id)));
  if (error) console.error("Could not remove a stored voice message:", error.message);
}

export async function removePhotos(participantId: string, photoIds: string[]) {
  if (!photoIds.length) return;
  const { error } = await storage().remove(photoIds.flatMap((id) => SIZES.map((s) => path(participantId, id, s))));
  // The database row is already gone, so a leftover encrypted file is only clutter.
  if (error) console.error("Could not remove stored photographs:", error.message);
}

/** Unlike the two above, this fails loudly: the owner asked for everything to go. */
export async function eraseFiles(participantId: string, photoIds: string[], voiceIds: string[]) {
  const paths = [...photoIds.flatMap((id) => SIZES.map((s) => path(participantId, id, s))), ...voiceIds.map((id) => voicePath(participantId, id))];
  if (!paths.length) return;
  const { error } = await storage().remove(paths);
  if (error) {
    console.error("Could not erase stored files:", error.message);
    throw new ApiError(502, "STORAGE_FAILED", "Their files couldn’t be erased, so nothing was deleted. Please try again in a moment.");
  }
}
