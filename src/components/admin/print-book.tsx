"use client";
import { useState } from "react";
import { Notice } from "@/components/scrapbook";
import { type Memory, useMemories } from "@/lib/client/useMemories";
import { FREE, MEMORIES, MESSAGE, type Question, answerText, relationshipLabel } from "@/lib/contribution";
import { type Shown, usePhotos } from "./photo";
import "./print.css";

type Part = "messages" | "memories" | "photographs" | "letters";
const PARTS: [Part, string][] = [["memories", "Memories and anecdotes"], ["messages", "Personal messages"], ["photographs", "Photographs"], ["letters", "Handwritten letters"]];

export function PrintBook() {
  const { data, error } = useMemories();
  const [person, setPerson] = useState("");
  const [parts, setParts] = useState<Set<Part>>(new Set(PARTS.map(([p]) => p)));
  const [full, setFull] = useState(false);
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p role="status">Loading…</p>;
  const people = data.people.filter((m) => m.answers || m.transcript || m.delivered_at);
  const shown = people.filter((m) => !person || m.id === person);
  return (
    <div>
      <div className="mb-8 space-y-5 print:hidden">
        <h1 className="text-5xl">Print layout</h1>
        <p className="max-w-2xl">Each person starts on a new 30 × 30 cm page. In the print window, choose “Save as PDF”, turn off headers and footers, and turn on background graphics.</p>
        <div className="flex flex-wrap items-end gap-6">
          <label>Include<select className="field mt-1" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{people.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <fieldset className="flex flex-wrap gap-x-5"><legend className="sr-only">Sections</legend>{PARTS.map(([p, label]) => <label key={p} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-raspberry" checked={parts.has(p)} onChange={(e) => { const next = new Set(parts); if (e.target.checked) next.add(p); else next.delete(p); setParts(next); }} />{label}</label>)}</fieldset>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-raspberry" checked={full} onChange={(e) => setFull(e.target.checked)} />Full-quality photographs (slower; best one person at a time)</label>
          <button className="btn btn-main" onClick={() => window.print()}>Print or save as PDF</button>
        </div>
      </div>
      <div className="book">{shown.map((m) => <Chapter key={`${m.id}-${full}`} m={m} parts={parts} size={full ? "full" : "thumb"} />)}</div>
    </div>
  );
}

function Chapter({ m, parts, size }: { m: Memory; parts: Set<Part>; size: "full" | "thumb" }) {
  const photos = usePhotos(m, size);
  const a = m.answers;
  const text = (title: string, qs: Question[]) => {
    const filled = a ? qs.filter((q) => answerText(a, q.key)) : [];
    if (!filled.length) return null;
    return <section className="book-page"><h3>{title}</h3><p className="book-by">{m.name}</p>{filled.map((q) => <div key={q.key} className="book-answer"><h4>{q.en}</h4><p>{answerText(a!, q.key)}</p></div>)}</section>;
  };
  // Up to four photographs a page. One with a long description gets pages of its own, so the text is never cut.
  const long = (p: Shown) => p.caption.length > 140 || p.caption.trim().split("\n").length > 3;
  const pages: Shown[][] = [];
  for (const p of photos ?? []) {
    const last = pages.at(-1);
    if (last && last.length < 4 && !long(p) && !long(last[0])) last.push(p); else pages.push([p]);
  }
  return (
    <article>
      <section className="book-page book-opener"><h2>{m.name}</h2>{a ? <><p>{[relationshipLabel(a.relationship), a.relationshipNote].filter(Boolean).join(" · ")}</p><p>{[a.whereMet, a.period].filter(Boolean).join(" · ")}</p>{answerText(a, "threeWords") ? <p className="book-words">{answerText(a, "threeWords")}</p> : null}</> : null}</section>
      {parts.has("memories") ? text("Our memories", MEMORIES.filter((q) => q.key !== "threeWords")) : null}
      {parts.has("messages") ? text("A few questions", MESSAGE) : null}
      {parts.has("messages") ? text("In their own words", FREE) : null}
      {parts.has("photographs") && a?.photos.length && !photos ? <p className="print:hidden">Loading photographs…</p> : null}
      {parts.has("photographs") ? pages.map((group, i) => <section key={i} className={`book-page ${long(group[0]) ? "book-story" : "book-photos"}`} data-count={group.length}>{group.map((p) => <figure key={p.id}>
        {/* eslint-disable-next-line @next/next/no-img-element -- decrypted in the browser */}
        {p.url ? <img src={p.url} alt={p.caption} /> : <p>This photograph couldn’t be opened.</p>}{p.caption ? <figcaption>{p.caption}</figcaption> : null}</figure>)}</section>) : null}
      {parts.has("letters") && (m.transcript || m.delivered_at) ? <section className="book-page"><h3>A letter</h3><p className="book-by">{m.name}</p>{m.transcript ? <div className="book-answer"><p>{m.transcript}</p></div> : <div className="book-pocket">Place the letter or its scan here</div>}</section> : null}
    </article>
  );
}
