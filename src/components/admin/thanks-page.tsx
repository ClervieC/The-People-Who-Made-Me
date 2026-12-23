"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, api, messageOf } from "@/lib/client/api";
import { preparePhoto } from "@/lib/client/images";
import { toB64 } from "@/lib/crypto";
import { formatDay } from "@/lib/dates";

type Lang = "en" | "fr";
type Person = { id: string; first_name: string; last_name: string; language: Lang; sent_at: string | null };
type Text = { subject: string; message: string };
const DRAFT = "tpwmm-thanks";
const START: Record<Lang, Text> = {
  en: { subject: "The book is open ❤️", message: "Hi {{first_name}},\n\nThe book is open, and I’ve read every word.\n\nThank you for taking the time to write to me, and for being part of my story.\n\n{{my_name}}" },
  fr: { subject: "Le livre est ouvert ❤️", message: "Bonjour {{first_name}},\n\nLe livre est ouvert, et j’ai lu chaque mot.\n\nMerci d’avoir pris le temps de m’écrire, et de faire partie de mon histoire.\n\n{{my_name}}" },
};

export function ThanksPage() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [text, setText] = useState(START);
  const [photo, setPhoto] = useState<{ data: string; url: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "error" | "info"; text: string } | null>(null);

  const load = useCallback(() => api<{ people: Person[] }>("admin/thanks").then((r) => {
    setPeople(r.people);
    // The draft stays on this computer until it's sent.
    try { const saved = localStorage.getItem(DRAFT); if (saved) setText({ ...START, ...JSON.parse(saved) }); } catch { /* start from the default text */ }
  }, (e) => setMessage({ tone: "error", text: messageOf(e) })), []);
  useEffect(() => { void load(); }, [load]);

  if (!people) return <div className="min-h-[60vh]" role="status">{message ? <Notice tone="error">{message.text}</Notice> : "Loading…"}</div>;
  const waiting = people.filter((p) => !p.sent_at && !skip.has(p.id));
  const languages = (["fr", "en"] as const).filter((l) => people.some((p) => p.language === l));
  const write = (l: Lang, change: Partial<Text>) => {
    const next = { ...text, [l]: { ...text[l], ...change } };
    setText(next);
    setConfirming(false);
    try { localStorage.setItem(DRAFT, JSON.stringify(next)); } catch { /* private window */ }
  };
  const send = (language: Lang, id?: string) => api<{ sent: boolean; to?: string }>("admin/thanks", "POST", { id, language, ...text[language], photo: photo?.data });

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setMessage(null);
    try { setMessage({ tone: "good", text: await work() }); } catch (e) { setMessage({ tone: "error", text: messageOf(e) }); }
    setBusy(false);
  }
  const choose = (file: File | undefined) => file && run(async () => {
    const { thumb } = await preparePhoto(file).catch(() => { throw new ApiFailure(0, "UNREADABLE_PHOTO", "This photograph couldn’t be read. Try a JPG, PNG or HEIC file."); });
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto({ data: toB64(new Uint8Array(await thumb.arrayBuffer())), url: URL.createObjectURL(thumb) });
    return "Photograph added.";
  });
  const sendAll = () => run(async () => {
    setConfirming(false);
    const failed: string[] = [];
    for (const [i, p] of waiting.entries()) {
      setMessage({ tone: "info", text: `Sending ${i + 1} of ${waiting.length}…` });
      try { await send(p.language, p.id); } catch (e) { failed.push(`${p.first_name} (${messageOf(e)})`); }
      await new Promise((r) => setTimeout(r, 600));
    }
    await load();
    if (failed.length) throw new ApiFailure(0, "PARTIAL", `${waiting.length - failed.length} sent. Not sent: ${failed.join(", ")}`);
    return `${waiting.length} thank-you ${waiting.length === 1 ? "email" : "emails"} sent.`;
  });

  return (
    <div className="max-w-3xl space-y-10">
      <div><h1 className="text-5xl">Say thank you</h1>
        <p className="mt-3">One email to everyone who took part, each in their own language. Nothing leaves until you press send, and nobody gets it twice.</p></div>
      {!people.length ? <p className="sheet p-8">Nobody took part, so there’s nobody to thank yet.</p> : <>
        <section className="space-y-6">
          <p>These are filled in for each person: <code>{"{{first_name}} {{my_name}}"}</code></p>
          {languages.map((l) => <fieldset key={l} className="space-y-3" disabled={busy}><legend className="font-display text-3xl font-semibold">{l === "en" ? "English" : "French"}</legend>
            <label className="block">Subject<input className="field mt-1" maxLength={200} value={text[l].subject} onChange={(e) => write(l, { subject: e.target.value })} /></label>
            <label className="block">Message<textarea className="field mt-1" rows={10} value={text[l].message} onChange={(e) => write(l, { message: e.target.value })} /></label>
            <button className="btn btn-quiet" onClick={() => run(async () => `Test sent to ${(await send(l)).to}.`)}>Send me a test in {l === "en" ? "English" : "French"}</button></fieldset>)}
        </section>
        <section className="space-y-4">
          <h2 className="text-3xl">A photograph</h2>
          <p>Optional. It goes under your message, for example a picture of the finished book.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
          {photo ? <img src={photo.url} alt="The photograph that will be sent" className="max-h-72 border-8 border-white shadow-md" /> : null}
          <div className="flex flex-wrap items-center gap-5">
            <label className="btn btn-quiet has-focus-visible:outline-3 has-focus-visible:outline-raspberry">{photo ? "Change it" : "Choose a photograph"}<input type="file" accept="image/jpeg,image/png,image/heic,image/heif,.heic" className="sr-only" disabled={busy} onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {photo ? <button className="link min-h-11" disabled={busy} onClick={() => { URL.revokeObjectURL(photo.url); setPhoto(null); }}>Remove</button> : null}
          </div>
        </section>
        <section className="space-y-4">
          <h2 className="text-3xl">Who gets it</h2>
          <ul className="grid gap-x-8 border-y border-sky py-2 sm:grid-cols-2">{people.map((p) => <li key={p.id}><label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 accent-raspberry" disabled={busy || !!p.sent_at} checked={!!p.sent_at || !skip.has(p.id)} onChange={(e) => { const next = new Set(skip); if (e.target.checked) next.delete(p.id); else next.add(p.id); setSkip(next); setConfirming(false); }} />
            <span>{p.first_name} {p.last_name} {p.sent_at ? <span className="text-slate">sent {formatDay(p.sent_at, "Europe/Paris")}</span> : null}</span></label></li>)}</ul>
          {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
          {waiting.length ? (confirming
            ? <span className="flex flex-wrap items-center gap-3">Email {waiting.length} {waiting.length === 1 ? "person" : "people"}{photo ? "" : ", without a photograph"}? <button className="btn btn-main" disabled={busy} onClick={sendAll}>Yes, send</button><button className="link min-h-11" onClick={() => setConfirming(false)}>Cancel</button></span>
            : <button className="btn btn-main" disabled={busy} onClick={() => setConfirming(true)}>Send to {waiting.length} {waiting.length === 1 ? "person" : "people"}</button>) : null}
        </section>
      </>}
    </div>
  );
}
