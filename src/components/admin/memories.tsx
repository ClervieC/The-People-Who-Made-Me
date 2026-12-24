"use client";
import { useState } from "react";
import { Confetti, Notice } from "@/components/scrapbook";
import { api, messageOf } from "@/lib/client/api";
import { type Memory, forgetMemories, loadPhotos, markOpened, useMemories } from "@/lib/client/useMemories";
import { ABOUT, FREE, MEMORIES, MESSAGE, RELATIONSHIPS, answerText, relationshipLabel } from "@/lib/contribution";
import { extensionOf, fileName } from "@/lib/export";
import { Envelopes } from "./envelopes";
import { saveBlob, usePhotos } from "./photo";
import { VoicePlayer } from "./voice";

export function Memories() {
  const { data, error } = useMemories();
  const [person, setPerson] = useState("");
  const [group, setGroup] = useState("");
  const [view, setView] = useState<"envelopes" | "book" | null>(null);
  const [justOpened, setJustOpened] = useState<string[]>([]);
  const [notSaved, setNotSaved] = useState(false);
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p className="min-h-[60vh]" role="status">Breaking the seals…</p>;
  const withContent = data.people.filter((m) => m.answers || m.damaged || m.letter_choice === "yes" || m.delivered_at);
  const shown = withContent.filter((m) => (!person || m.id === person) && (!group || m.answers?.relationship === group));
  const opened = new Set([...withContent.filter((m) => m.unsealed_at).map((m) => m.id), ...justOpened]);
  const open = (m: Memory) => {
    setView("envelopes"); // stays here even once the last one is open
    setJustOpened((ids) => [...ids, m.id]);
    markOpened(m).then(() => setNotSaved(false), (e) => { console.error(e); setNotSaved(true); });
  };
  const envelopes = view ? view === "envelopes" : withContent.some((m) => !m.unsealed_at);
  return (
    <div>
      {envelopes ? null : <Confetti />}
      <p className="hand">The Memories</p>
      <h1 className="text-[clamp(3rem,8vw,5.5rem)]">The People Who <em className="not-italic text-raspberry">Made</em> Me</h1>
      {withContent.length ? <button className="link mb-8 mt-3 min-h-11" onClick={() => setView(envelopes ? "book" : "envelopes")}>{envelopes ? "Show everything on one page" : "Open them one envelope at a time"}</button> : null}
      {notSaved ? <div className="mb-6"><Notice tone="error">This envelope couldn’t be marked as opened, so it may look sealed next time. You can keep reading.</Notice></div> : null}
      {envelopes ? <Envelopes people={withContent} opened={opened} onOpen={open} /> : <>
      <div className="mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
        <label>Person<select className="field mt-1" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{withContent.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label>How we know each other<select className="field mt-1" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">Any</option>{RELATIONSHIPS.map(([k, en]) => <option key={k} value={k}>{en}</option>)}</select></label>
      </div>
      <p className="mt-4 text-slate" role="status">{shown.length} {shown.length === 1 ? "contribution" : "contributions"}</p>
      <div className="mt-8 space-y-20">{shown.map((m) => <Spread key={m.id} m={m} />)}</div>
      {!shown.length ? <p className="sheet mt-6 p-8">No contributions match these filters.</p> : null}
      </>}
    </div>
  );
}

function Spread({ m }: { m: Memory }) {
  const photos = usePhotos(m, "thumb");
  const [error, setError] = useState("");
  const a = m.answers;

  async function download(id: string, index: number) {
    setError("");
    try {
      const photo = (await loadPhotos(m, "full")).find((p) => p.id === id)!;
      const blob = await photo.load();
      await saveBlob(blob, `${fileName(m.name)}-${index + 1}.${extensionOf(blob)}`);
    } catch (e) { setError(messageOf(e)); }
  }

  return (
    <article className="sheet px-5 py-10 sm:px-12 sm:py-14">
      <header className="border-b border-sky pb-6">
        <h2 className="text-5xl">{m.name}</h2>
        <p className="mt-2 text-slate">{a ? [relationshipLabel(a.relationship), a.relationshipNote].filter(Boolean).join(" · ") : null}</p>
        {a && !m.submitted_at ? <p className="mt-2 text-slate">Saved but never marked as finished.</p> : null}
      </header>
      {m.damaged ? <div className="mt-6"><Notice tone="error">This contribution couldn’t be opened. The other ones aren’t affected.</Notice></div> : null}
      {a ? <div className="mt-8 columns-1 gap-12 lg:columns-2">
        {[...ABOUT, ...MEMORIES, ...MESSAGE, ...FREE].filter((q) => answerText(a, q.key)).map((q) => (
          <section key={q.key} className="mb-9 break-inside-avoid-column"><h3 className="font-sans text-[0.9375rem] font-normal leading-snug text-slate">{q.en}</h3>
            <p className={`mt-2 whitespace-pre-wrap break-words ${q.key === "threeWords" || q.key === "oneThing" ? "font-display text-3xl leading-snug" : "text-lg"}`}>{answerText(a, q.key)}</p></section>
        ))}</div> : null}
      {a?.photos.length ? (photos ? (
        <ul className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{photos.map((p, i) => (
          <li key={p.id} className={`h-fit border border-sky/60 bg-white p-3 shadow-md ${["sm:-rotate-1", "sm:rotate-1", "sm:rotate-0"][i % 3]}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- decrypted in the browser */}
            {p.url ? <img src={p.url} alt={p.caption || `Photograph ${i + 1} from ${m.name}`} className="w-full" /> : <p className="p-6 text-raspberry">This photograph couldn’t be opened.</p>}
            {p.caption ? <p className="hand mt-3 whitespace-pre-wrap break-words text-center">{p.caption}</p> : null}
            <button className="link mt-1 min-h-11 text-[0.9375rem]" onClick={() => download(p.id, i)}>Download original</button></li>))}</ul>
      ) : <p className="mt-6">Developing the photographs…</p>) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <VoicePlayer m={m} />
      <Transcript m={m} />
    </article>
  );
}

function Transcript({ m }: { m: Memory }) {
  const [text, setText] = useState(m.transcript ?? "");
  const [state, setState] = useState("");
  if (m.letter_choice !== "yes" && !m.delivered_at && !m.transcript) return null;
  return (
    <form className="mt-10 border-t border-sky pt-7" onSubmit={async (e) => {
      e.preventDefault();
      setState("Saving…");
      try { await api("admin/memories/transcript", "PUT", { id: m.id, transcript: text }); forgetMemories(); setState("Saved"); } catch (err) { setState(messageOf(err)); }
    }}>
      <label className="block"><span className="font-display text-3xl font-semibold">Handwritten letter</span><span className="mt-1 block text-slate">Type it out here to include it in the exports and the print layout.</span>
        <textarea className="ruled mt-4" value={text} onChange={(e) => { setText(e.target.value); setState(""); }} /></label>
      <div className="mt-3 flex items-center gap-4"><button className="btn btn-quiet">Save letter</button><span role="status">{state}</span></div>
    </form>
  );
}
