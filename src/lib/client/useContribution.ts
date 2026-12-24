"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Answers, emptyAnswers } from "../contribution";
import {
  type Bytes, ctx, decrypt, decryptJson, deriveLink, encrypt, encryptJson, importAes, randomBytes, seal, unwrapContentKey, wrapContentKey,
} from "../crypto";
import { ApiFailure, api } from "./api";
import { audioBlob, readAudio } from "./audio";
import { preparePhoto, putFile } from "./images";
import { currentLink } from "./link";

export type LetterChoice = "yes" | "online" | "undecided";
export type LetterStatus = "planning" | "sent" | "unsure";
export type Letter = { choice: LetterChoice | null; status: LetterStatus | null };
export type Voice = { id: string; url: string | null; failed?: boolean };
/** `sent`: what is on screen is what the owner has. */
export type Poll = { choice: "january" | "summer" | null; ideas: string; sent: boolean };
export type SaveState = "idle" | "waiting" | "saving" | "saved" | "error";

type Loaded = {
  participant: { id: string; first_name: string; last_name: string; email: string | null };
  keepLink: boolean; ownerName: string; deadline: string; revealAt: string; timezone: string; locked: boolean; revealed: boolean; publicKey: string;
  contribution: { ciphertext: string; wrapped_key: string; version: number; submitted_at: string | null } | null;
  photos: string[]; thumbs: Record<string, string>; letter: Letter; letterReceivedAt: string | null; poll: Poll | null; voice: { id: string; url: string } | null;
};
export type Info = Pick<Loaded, "ownerName" | "deadline" | "revealAt" | "timezone" | "locked" | "revealed" | "letterReceivedAt"> & { firstName: string };

type Engine = {
  id: string; key: CryptoKey; version: number; doc: Answers; dirty: boolean;
  newKeys?: { wrapped: string; sealed: string; vault: string };
  running: Promise<void> | null; timer?: ReturnType<typeof setTimeout>; stopped: boolean;
};

const FINAL = new Set(["CHANGED_ELSEWHERE", "DEADLINE_PASSED", "NO_SESSION"]);

/** Writes until nothing is pending. Calls share one queue, so saves can't overlap. */
async function persist(e: Engine, setSave: (s: SaveState) => void, setError: (e: unknown) => void): Promise<void> {
  while (e.running) await e.running;
  if (e.stopped || (!e.dirty && !e.newKeys)) return;
  clearTimeout(e.timer);
  setSave("saving");
  e.running = (async () => {
    while (e.dirty || e.newKeys) {
      e.dirty = false;
      const ciphertext = await encryptJson(e.key, e.doc, ctx.answers(e.id));
      const res = await api<{ version: number }>("participant/contribution", "PUT", { ciphertext, version: e.version, keys: e.newKeys });
      e.version = res.version;
      e.newKeys = undefined;
    }
  })();
  try {
    await e.running;
    setError(null);
    setSave("saved");
  } catch (err) {
    e.dirty = true;
    setError(err);
    setSave("error");
    if (err instanceof ApiFailure && FINAL.has(err.code)) e.stopped = true;
    else e.timer = setTimeout(() => void persist(e, setSave, setError).catch(() => {}), 5000);
    throw err;
  } finally {
    e.running = null;
  }
}

/** Loads, decrypts and autosaves one person's contribution. Plaintext never leaves this tab. */
export function useContribution() {
  const engine = useRef<Engine | null>(null);
  const letterQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [letter, setLetterState] = useState<Letter>({ choice: null, status: null });
  const [poll, setPoll] = useState<Poll | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [voice, setVoice] = useState<Voice | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<unknown>(null);
  const [loadError, setLoadError] = useState<unknown>(null);

  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    (async () => {
      const secret = currentLink();
      if (!secret) throw new ApiFailure(401, "NO_SESSION", "No link");
      const { wrapKey } = await deriveLink(secret);
      const data = await api<Loaded>("participant/contribution");
      if (data.keepLink) void api("participant/keep-link", "POST", { secret }).catch((e) => console.warn("Email login isn’t ready yet", e));
      const id = data.participant.id;
      const fullName = `${data.participant.first_name} ${data.participant.last_name}`.trim();
      let raw: Bytes;
      let doc = emptyAnswers(fullName, data.participant.email ?? "");
      let newKeys: Engine["newKeys"];
      if (data.contribution) {
        raw = await unwrapContentKey(wrapKey, data.contribution.wrapped_key, id);
        doc = { ...doc, ...(await decryptJson<Answers>(await importAes(raw), data.contribution.ciphertext, ctx.answers(id))) };
      } else {
        raw = randomBytes(32);
        newKeys = { wrapped: await wrapContentKey(wrapKey, raw, id), sealed: await seal(data.publicKey, raw, ctx.contentKey(id)), vault: data.publicKey };
      }
      // The stored files decide which photographs exist; the document adds order and captions.
      const known = doc.photos.filter((p) => data.photos.includes(p.id));
      const extra = data.photos.filter((p) => !known.some((k) => k.id === p)).map((p) => ({ id: p, caption: "" }));
      doc.photos = [...known, ...extra];
      if (!live) return;
      const key = await importAes(raw);
      engine.current = { id, key, version: data.contribution?.version ?? 0, doc, dirty: false, newKeys, running: null, stopped: data.locked };
      setAnswers(doc);
      setLetterState(data.letter);
      setPoll(data.poll);
      setSubmittedAt(data.contribution?.submitted_at ?? null);
      if (data.voice) {
        const { id: voiceId, url: address } = data.voice;
        setVoice({ id: voiceId, url: null });
        // Only if it hasn't been replaced while this was loading.
        const show = (v: Voice) => { if (live) setVoice((now) => (now?.id === voiceId ? v : now)); };
        void (async () => {
          const res = await fetch(address);
          if (!res.ok) throw new Error(`Status ${res.status}`);
          const url = URL.createObjectURL(audioBlob(await decrypt(key, new Uint8Array(await res.arrayBuffer()), ctx.voice(id, voiceId))));
          urls.push(url);
          show({ id: voiceId, url });
        })().catch((e) => { console.error("Could not load the voice message", e); show({ id: voiceId, url: null, failed: true }); });
      }
      setInfo({ ownerName: data.ownerName, deadline: data.deadline, revealAt: data.revealAt, timezone: data.timezone, locked: data.locked, revealed: data.revealed, letterReceivedAt: data.letterReceivedAt, firstName: data.participant.first_name });
      await Promise.all(data.photos.map(async (photo) => {
        try {
          const res = await fetch(data.thumbs[photo]);
          const plain = await decrypt(key, new Uint8Array(await res.arrayBuffer()), ctx.photo(id, photo, "thumb"));
          const url = URL.createObjectURL(new Blob([plain], { type: "image/jpeg" }));
          urls.push(url);
          if (live) setThumbs((t) => ({ ...t, [photo]: url }));
        } catch (e) { console.error("Could not load a photograph preview", e); }
      }));
    })().catch((e) => { if (live) setLoadError(e); });
    return () => { live = false; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  const flush = useCallback(async () => {
    if (engine.current) await persist(engine.current, setSave, setSaveError);
  }, []);

  const update = useCallback((change: (a: Answers) => Answers) => {
    const e = engine.current;
    if (!e || e.stopped) return;
    e.doc = change(e.doc);
    e.dirty = true;
    setAnswers(e.doc);
    setSave("waiting");
    clearTimeout(e.timer);
    e.timer = setTimeout(() => void flush().catch(() => {}), 1000);
  }, [flush]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void flush().catch(() => {}); };
    const onLeave = (ev: BeforeUnloadEvent) => { if (engine.current && (engine.current.dirty || engine.current.running) && !engine.current.stopped) ev.preventDefault(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("beforeunload", onLeave); };
  }, [flush]);

  const uploadPhoto = useCallback(async (file: File, onProgress: (fraction: number) => void, replaces?: string) => {
    const e = engine.current;
    if (!e) return;
    await flush(); // makes sure the key is stored before anything is encrypted with it
    const { full, thumb } = await preparePhoto(file);
    const { id, urls } = await api<{ id: string; urls: { full: string; thumb: string } }>("participant/photos", "POST", {});
    const lock = async (b: Blob, size: "full" | "thumb") => encrypt(e.key, await b.arrayBuffer(), ctx.photo(e.id, id, size));
    const small = await lock(thumb, "thumb");
    const big = await lock(full, "full");
    const total = small.length + big.length;
    await putFile(urls.thumb, small, (n) => onProgress(n / total));
    await putFile(urls.full, big, (n) => onProgress((small.length + n) / total));
    await api(`participant/photos/${id}`, "POST", { replaces });
    setThumbs((t) => ({ ...t, [id]: URL.createObjectURL(thumb) }));
    update((a) => ({
      ...a,
      photos: replaces && a.photos.some((p) => p.id === replaces)
        ? a.photos.map((p) => (p.id === replaces ? { ...p, id } : p))
        : [...a.photos, { id, caption: "" }],
    }));
  }, [flush, update]);

  const removePhoto = useCallback(async (id: string) => {
    await api(`participant/photos/${id}`, "DELETE");
    update((a) => ({ ...a, photos: a.photos.filter((p) => p.id !== id) }));
  }, [update]);

  const uploadVoice = useCallback(async (audio: Blob, onProgress: (fraction: number) => void) => {
    const e = engine.current;
    if (!e) return;
    const plain = await readAudio(audio);
    await flush(); // the key must be stored before anything is encrypted with it
    const { id, url } = await api<{ id: string; url: string }>("participant/voice", "POST", {});
    const locked = await encrypt(e.key, plain, ctx.voice(e.id, id));
    await putFile(url, locked, (n) => onProgress(n / locked.length));
    await api(`participant/voice/${id}`, "POST", {});
    setVoice({ id, url: URL.createObjectURL(audioBlob(plain)) });
  }, [flush]);

  const removeVoice = useCallback(async () => {
    await api("participant/voice", "DELETE");
    setVoice(null);
  }, []);

  const setLetter = useCallback(async (next: { choice: LetterChoice; status: LetterStatus | null }) => {
    const before = letter;
    setLetterState({ choice: next.choice, status: next.choice === "yes" ? next.status : null });
    // One at a time, so quick changes are stored in the order they were made.
    const sending = letterQueue.current.catch(() => {}).then(() => api("participant/letter", "PUT", next));
    letterQueue.current = sending;
    try {
      await sending;
    } catch (e) {
      setLetterState(before);
      throw e;
    }
  }, [letter]);

  const submit = useCallback(async () => {
    await flush();
    const res = await api<{ submittedAt: string }>("participant/submit", "POST", {});
    setSubmittedAt(res.submittedAt);
  }, [flush]);

  // Kept here so that an unsent idea survives moving between steps.
  const editPoll = useCallback((change: Partial<Pick<Poll, "choice" | "ideas">>) => setPoll((p) => p && { ...p, ...change, sent: false }), []);
  const sendPoll = useCallback(async () => {
    if (!poll) return;
    await api("participant/poll", "PUT", { choice: poll.choice, ideas: poll.ideas });
    // Anything typed while this was sending still needs sending.
    setPoll((p) => p && { ...p, sent: p.choice === poll.choice && p.ideas === poll.ideas });
  }, [poll]);

  return { answers, info, letter, poll, editPoll, sendPoll, voice, uploadVoice, removeVoice, submittedAt, thumbs, save, saveError, loadError, update, flush, uploadPhoto, removePhoto, setLetter, submit };
}

export type Contribution = ReturnType<typeof useContribution>;
