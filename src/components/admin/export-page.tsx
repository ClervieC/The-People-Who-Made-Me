"use client";
import { downloadZip } from "client-zip";
import Link from "next/link";
import { useState } from "react";
import { Notice } from "@/components/scrapbook";
import { audioType } from "@/lib/client/audio";
import { type Memory, loadPhotos, loadVoice, useMemories } from "@/lib/client/useMemories";
import { contributionsJson, extensionOf, folderOf, participantsCsv, writtenText } from "@/lib/export";
import { saveBlob } from "./photo";

const text = (s: string, type: string) => new Blob([s], { type: `${type};charset=utf-8` });

export function ExportPage() {
  const { data, error } = useMemories();
  const [person, setPerson] = useState("");
  const [status, setStatus] = useState<{ tone: "info" | "good" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p role="status">Loading…</p>;
  const all = data.people;
  const chosen = person ? all.filter((m) => m.id === person) : all;
  const total = chosen.reduce((n, m) => n + (m.answers?.photos.length ?? 0), 0);

  const voices = chosen.filter((m) => m.voice_id && m.key);

  async function archive(withText: boolean, withPhotos: boolean, withVoices: boolean, name: string) {
    setBusy(true);
    let done = 0;
    const missing: string[] = [];
    async function* files() {
      if (withText) {
        yield { name: "participants.csv", input: text(participantsCsv(chosen), "text/csv") };
        yield { name: "contributions.json", input: text(contributionsJson(chosen), "application/json") };
        for (const m of chosen) if (m.answers || m.transcript) yield { name: `${folderOf(m, all.indexOf(m))}/words.txt`, input: text(writtenText(m), "text/plain") };
      }
      if (withPhotos) for (const m of chosen) for (const [i, p] of (await loadPhotos(m, "full")).entries()) {
        setStatus({ tone: "info", text: `Photograph ${++done} of ${total}…` });
        try {
          const blob = await p.load();
          yield { name: `${folderOf(m, all.indexOf(m))}/photo-${String(i + 1).padStart(2, "0")}.${extensionOf(blob)}`, input: blob };
        } catch (e) { console.error(e); missing.push(`${m.name}, photograph ${i + 1}`); }
      }
      if (withVoices) for (const [i, m] of voices.entries()) {
        setStatus({ tone: "info", text: `Voice message ${i + 1} of ${voices.length}…` });
        try {
          const blob = (await loadVoice(m))!;
          const extension = audioType(new Uint8Array(await blob.slice(0, 16).arrayBuffer()))?.extension ?? "m4a";
          yield { name: `${folderOf(m, all.indexOf(m))}/voice-message.${extension}`, input: blob };
        } catch (e) { console.error(e); missing.push(`${m.name}, voice message`); }
      }
    }
    try {
      await saveBlob(await downloadZip(files()).blob(), name);
      setStatus(missing.length ? { tone: "error", text: `Downloaded, but these are missing: ${missing.join("; ")}. Please try again.` } : { tone: "good", text: "Your download is ready." });
    } catch (e) { console.error(e); setStatus({ tone: "error", text: "The archive couldn’t be made. Try one person at a time." }); }
    setBusy(false);
  }

  const row = (title: string, about: string, action: React.ReactNode) => <li className="flex flex-wrap items-center justify-between gap-4 py-5"><div className="max-w-xl"><h2 className="text-2xl">{title}</h2><p>{about}</p></div>{action}</li>;
  const button = (label: string, onClick: () => void) => <button className="btn btn-quiet" disabled={busy} onClick={onClick}>{label}</button>;
  return (
    <div className="max-w-4xl">
      <h1 className="text-5xl">Take it all home</h1>
      <p className="mt-3">Files are unlocked in your browser and saved to this computer. Keep a copy somewhere safe.</p>
      <label className="mt-7 block max-w-sm">Include<select className="field mt-1" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{all.map((m: Memory) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      {status ? <div className="mt-5"><Notice tone={status.tone}>{status.text}</Notice></div> : null}
      <ul className="mt-6 divide-y divide-sand border-y border-sand">
        {row("Everything", `Words, captions, letters you’ve typed out ${total} original photographs and ${voices.length} voice ${voices.length === 1 ? "message" : "messages"}, in one folder per person.`, <button className="btn btn-main" disabled={busy} onClick={() => archive(true, true, true, "the-people-who-made-me.zip")}>Download all (ZIP)</button>)}
        {row("Written contributions", "A readable text file for each person, plus the data files.", button("Download words (ZIP)", () => archive(true, false, false, "written-contributions.zip")))}
        {row("Original photographs", "Print-size files, up to 3600 pixels on the long side.", button("Download photographs (ZIP)", () => archive(false, true, false, "photographs.zip")))}
        {voices.length ? row("Voice messages", "One audio file per person, to play on any computer or phone.", button("Download voices (ZIP)", () => archive(false, false, true, "voice-messages.zip"))) : null}
        {row("Participant list", "Names, emails, relationships and letter status, for a spreadsheet.", button("Download CSV", () => saveBlob(text(participantsCsv(chosen), "text/csv"), "participants.csv")))}
        {row("Contribution data", "Every answer in a structured file.", button("Download JSON", () => saveBlob(text(contributionsJson(chosen), "application/json"), "contributions.json")))}
        {row("Print layout", "30 × 30 cm pages, arranged person by person, to print or save as PDF.", <Link href="/admin/print" className="btn btn-quiet">Open print layout</Link>)}
      </ul>
    </div>
  );
}
