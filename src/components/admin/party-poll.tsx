"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/scrapbook";
import { api, messageOf } from "@/lib/client/api";
import { formatDay } from "@/lib/dates";
import { SendButtons } from "./messages";

type Person = {
  id: string; first_name: string; last_name: string; language: "en" | "fr"; asked: boolean; choice: "january" | "summer" | null; ideas: string;
  answered_at: string | null; sent_at: string | null; by_message: boolean;
};
type Data = { people: Person[]; timezone: string; ownerName: string };
const LABEL = { january: "January 2028", summer: "Summer 2028" };
const nameOf = (p: Person) => `${p.first_name} ${p.last_name}`.trim();

/** For people who may not come back to their page by themselves. No link: theirs keeps working. */
function askText(p: Person, { timezone, ownerName }: Data) {
  const day = formatDay(p.sent_at!, timezone, p.language);
  return p.language === "fr"
    ? `Coucou ${p.first_name} ! J’ai ajouté une petite question sur ta page : tu préfères fêter mes 30 ans en janvier 2028 ou en été 2028 ? Et si tu as des idées de choses à faire, je prends ! Ton lien personnel est dans ${p.by_message ? "mon message" : "mon e-mail"} du ${day}.\n\n${ownerName}`
    : `Hi ${p.first_name}! I’ve added a little question to your page: would you rather celebrate my 30th in January 2028 or in summer 2028? And if you have ideas for what to do, I’d love them! Your personal link is in my ${p.by_message ? "message" : "email"} from ${day}.\n\n${ownerName}`;
}

export function PartyPoll() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState("");
  const load = useCallback(() => api<Data>("admin/poll").then(setData, (e) => setError(messageOf(e))), []);
  useEffect(() => { void load(); }, [load]);

  async function ask(ids: string[], asked: boolean) {
    setBusy(true);
    setError("");
    try { await api("admin/poll", "PUT", { ids, asked }); await load(); } catch (e) { setError(messageOf(e)); }
    setBusy(false);
  }
  if (!data) return <div className="min-h-[60vh]" role="status">{error ? <Notice tone="error">{error}</Notice> : "Loading…"}</div>;
  const asked = data.people.filter((p) => p.asked), answered = asked.filter((p) => p.answered_at), waiting = asked.filter((p) => !p.answered_at);
  const votes = (c: Person["choice"]) => asked.filter((p) => p.choice === c && p.answered_at).length;
  const most = Math.max(votes("january"), votes("summer"), 1);

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-5xl">January or summer?</h1>
        <p className="mt-3 max-w-2xl">The people you tick below see one extra question on their page: when to celebrate your 30th, and what to do. You see their answers straight away, and their page tells them so. The rest of what they write stays sealed.</p>
      </section>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {asked.length ? <section aria-labelledby="results">
        <h2 id="results" className="text-3xl">Answers</h2>
        <p className="mt-1 text-slate">{answered.length} of {asked.length} answered</p>
        <dl className="mt-5 max-w-2xl space-y-4">{(["january", "summer"] as const).map((c) => (
          <div key={c}><dt className="flex justify-between gap-4 font-medium"><span>{LABEL[c]}</span><span>{votes(c)}</span></dt>
            <dd className="mt-1 h-5 overflow-hidden rounded-full bg-[#d9eefb]"><div className={`h-full rounded-full ${c === "january" ? "bg-azure" : "bg-pink"}`} style={{ width: `${(votes(c) / most) * 100}%` }} /></dd></div>))}</dl>
        {answered.length ? <ul className="mt-8 grid gap-5 sm:grid-cols-2">{answered.map((p) => (
          <li key={p.id} className={`sheet border-t-8 p-5 ${p.choice === "january" ? "border-azure" : p.choice === "summer" ? "border-pink" : "border-sun"}`}>
            <h3 className="text-xl">{nameOf(p)}</h3><p className="text-slate">{p.choice ? LABEL[p.choice] : "No preference given"}</p>
            {p.ideas ? <p className="mt-3 whitespace-pre-wrap break-words">{p.ideas}</p> : null}</li>))}</ul> : null}
      </section> : null}

      {waiting.length ? <section aria-labelledby="waiting">
        <h2 id="waiting" className="text-3xl">Waiting for</h2>
        <p className="mt-1 max-w-2xl">They’ll see the question next time they open their page. No email goes out, so you can also tell them yourself.</p>
        <ul className="mt-4 divide-y divide-sky border-y border-sky">{waiting.map((p) => (
          <li key={p.id} className="py-2"><div className="flex flex-wrap items-center justify-between gap-x-4"><strong className="font-medium">{nameOf(p)}</strong>
            {p.sent_at ? <button className="link min-h-11" aria-expanded={writing === p.id} aria-label={`Write to ${nameOf(p)}`} onClick={() => setWriting(writing === p.id ? "" : p.id)}>{writing === p.id ? "Close" : "Write to them"}</button>
              : <span className="py-2 text-[0.9375rem] text-slate">Not invited yet</span>}</div>
            {writing === p.id && p.sent_at ? <div className="pb-4"><p className="mt-2 max-w-2xl whitespace-pre-wrap rounded-xl bg-mist p-4">{askText(p, data)}</p><SendButtons text={askText(p, data)} /></div> : null}</li>))}</ul>
      </section> : null}

      <section aria-labelledby="who">
        <div className="flex flex-wrap items-center gap-x-6"><h2 id="who" className="mr-auto text-3xl">Who gets the question</h2>
          {asked.length < data.people.length ? <button className="link min-h-11" disabled={busy} onClick={() => ask(data.people.map((p) => p.id), true)}>Tick everyone</button> : null}
          {asked.length ? <button className="link min-h-11" disabled={busy} onClick={() => ask(data.people.map((p) => p.id), false)}>Untick everyone</button> : null}</div>
        <p className="mt-1 max-w-2xl text-slate">Unticking someone hides the question and their answer. Both come back if you tick them again.</p>
        {data.people.length ? <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{data.people.map((p) => (
          <li key={p.id}><label className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-sky py-2"><input type="checkbox" className="size-5 shrink-0 accent-raspberry" checked={p.asked} disabled={busy} onChange={(e) => ask([p.id], e.target.checked)} /><span className="min-w-0 break-words">{nameOf(p)}</span></label></li>))}</ul>
          : <p className="sheet mt-4 p-8">Add people first, on the People page.</p>}
      </section>
    </div>
  );
}
