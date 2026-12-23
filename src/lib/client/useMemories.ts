"use client";
import { useEffect, useState } from "react";
import { type Answers, emptyAnswers } from "../contribution";
import { ctx, decrypt, decryptJson, importAes, unseal } from "../crypto";
import { api, messageOf } from "./api";
import { audioBlob } from "./audio";

type Row = {
  id: string; first_name: string; last_name: string; email: string; language: string;
  ciphertext: string | null; sealed_key: string | null; started_at: string | null; updated_at: string | null; submitted_at: string | null;
  letter_choice: string | null; letter_status: string | null; delivered_at: string | null; transcript: string | null; photo_ids: string[]; voice_id: string | null; unsealed_at: string | null;
};
export type Memory = Omit<Row, "ciphertext" | "sealed_key" | "photo_ids"> & { name: string; answers: Answers | null; key: CryptoKey | null; damaged: boolean };
export type Memories = { people: Memory[]; timezone: string; ownerName: string };

let cache: Promise<Memories> | null = null;

async function load(): Promise<Memories> {
  const data = await api<{ privateKey: string; people: Row[]; timezone: string; ownerName: string }>("admin/memories");
  const people = await Promise.all(data.people.map(async ({ ciphertext, sealed_key, photo_ids, ...row }): Promise<Memory> => {
    const listed = `${row.first_name} ${row.last_name}`.trim();
    if (!ciphertext || !sealed_key) return { ...row, name: listed, answers: null, key: null, damaged: false };
    try {
      const key = await importAes(await unseal(data.privateKey, sealed_key, ctx.contentKey(row.id)));
      const answers = { ...emptyAnswers(listed, row.email), ...(await decryptJson<Answers>(key, ciphertext, ctx.answers(row.id))) };
      const known = answers.photos.filter((p) => photo_ids.includes(p.id));
      answers.photos = [...known, ...photo_ids.filter((id) => !known.some((k) => k.id === id)).map((id) => ({ id, caption: "" }))];
      return { ...row, name: answers.fullName.trim() || listed, answers, key, damaged: false };
    } catch (e) {
      console.error("Could not open a contribution", e);
      return { ...row, name: listed, answers: null, key: null, damaged: true };
    }
  }));
  return { people, timezone: data.timezone, ownerName: data.ownerName };
}

/** Remembered on the server, and here too so that leaving the page and coming back agrees. */
export async function markOpened(m: Memory) {
  if (m.unsealed_at) return;
  m.unsealed_at = new Date().toISOString();
  await api("admin/memories/open", "POST", { id: m.id });
}

export function forgetMemories() { cache = null; }

export function useMemories() {
  const [data, setData] = useState<Memories | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    cache ??= load();
    cache.then((d) => live && setData(d), (e) => { cache = null; if (live) setError(messageOf(e)); });
    return () => { live = false; };
  }, []);
  return { data, error };
}

export async function loadVoice(m: Memory): Promise<Blob | null> {
  if (!m.key || !m.voice_id) return null;
  const { url } = await api<{ url: string }>("admin/memories/voice", "POST", { id: m.id });
  const res = await fetch(url);
  if (!res.ok) throw new Error("The voice message could not be downloaded");
  return audioBlob(await decrypt(m.key, new Uint8Array(await res.arrayBuffer()), ctx.voice(m.id, m.voice_id)));
}

export async function loadPhotos(m: Memory, size: "full" | "thumb"): Promise<{ id: string; caption: string; load: () => Promise<Blob> }[]> {
  if (!m.key || !m.answers?.photos.length) return [];
  const { urls } = await api<{ urls: Record<string, string> }>("admin/memories/photos", "POST", { id: m.id, size });
  return m.answers.photos.map((p) => ({
    ...p,
    load: async () => {
      const res = await fetch(urls[p.id]);
      if (!res.ok) throw new Error(`Photograph ${p.id} could not be downloaded`);
      const plain = await decrypt(m.key!, new Uint8Array(await res.arrayBuffer()), ctx.photo(m.id, p.id, size));
      return new Blob([plain], { type: plain[0] === 0x89 ? "image/png" : "image/jpeg" });
    },
  }));
}
