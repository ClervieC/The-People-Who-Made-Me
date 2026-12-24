"use client";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import { ABOUT, FREE, MEMORIES, MESSAGE, type Question, answerText, relationshipLabel } from "@/lib/contribution";
import { formatDay } from "@/lib/dates";
import { needsOf } from "./needs";
import { Card } from "./parts";

/** Everything someone has put in, section by section. `go` is left out when nothing can change any more. */
export function Summary({ c, go }: { c: Contribution; go?: (step: number) => void }) {
  const { lang, L } = useLanguage();
  const a = c.answers!;
  const answers = (questions: Question[], empty = L("Nothing here, and that’s fine.", "Rien ici, et c’est très bien.")) => {
    const filled = questions.filter((q) => answerText(a, q.key));
    if (!filled.length) return <p className="text-slate">{empty}</p>;
    return <dl className="space-y-6">{filled.map((q) => <div key={q.key}><dt className="text-[0.9375rem] text-slate">{L(q.en, q.fr)}</dt>
      {q.key === "threeWords" ? <dd className="mt-2 flex flex-wrap gap-2">{a.threeWords.filter((w) => w.trim()).map((w, i) => <span key={i} className={`rounded-full px-4 py-1.5 font-display text-lg ${["bg-[#ffe6ef]", "bg-[#e0f3fe]", "bg-[#fff3cc]"][i]}`}>{w}</span>)}</dd>
        : <dd className="mt-1 whitespace-pre-wrap break-words text-lg">{answerText(a, q.key)}</dd>}</div>)}</dl>;
  };
  const received = c.info!.letterReceivedAt;
  const letter = received ? L(`Your letter arrived. Noted on ${formatDay(received, c.info!.timezone, lang)}.`, `Ta lettre est bien arrivée, c’est noté le ${formatDay(received, c.info!.timezone, lang)}.`) : { yes: { planning: L("You plan to send a letter.", "Tu comptes envoyer une lettre."), sent: L("Your letter is on its way.", "Ta lettre est en route."), unsure: L("You’d like to send a letter, but aren’t sure yet.", "Tu aimerais envoyer une lettre, sans certitude.") }[c.letter.status ?? "planning"],
    online: L("You’re writing online only.", "Tu écris uniquement en ligne."), undecided: L("You haven’t decided about a letter yet.", "Tu n’as pas encore décidé pour la lettre."), none: L("You haven’t said whether you’ll send a letter.", "Tu n’as pas indiqué si tu enverras une lettre.") }[c.letter.choice ?? "none"];

  const section = (title: string, step: number, content: React.ReactNode) => (
    <Card tone={step}>
      <section>
        <div className="mb-4 flex items-start justify-between gap-4"><h2 className="pt-1.5 text-2xl sm:text-3xl">{title}</h2>
          {go ? <button className="btn btn-quiet min-h-11 px-4 py-1.5 text-[0.9375rem]" onClick={() => go(step)} aria-label={`${L("Edit", "Modifier")}: ${title}`}>{L("Edit", "Modifier")}</button> : null}</div>
        {content}
      </section>
    </Card>
  );

  return (
    <div className="space-y-6">
      {section(L("A little about you", "Un peu de toi"), 0, <>
        <p className="text-lg font-medium">{a.fullName || "—"}</p><p>{a.email}</p>
        <p>{[relationshipLabel(a.relationship, lang), a.relationshipNote].filter(Boolean).join(" · ")}</p>
        {ABOUT.some((q) => answerText(a, q.key)) ? <div className="mt-5">{answers(ABOUT)}</div> : null}</>)}
      {section(L("Our memories", "Nos souvenirs"), 1, answers(MEMORIES))}
      {section(L("A few questions for you", "Quelques questions pour toi"), 2, answers(MESSAGE))}
      {section(L("A handwritten letter", "Une lettre manuscrite"), 3, <p>{letter}</p>)}
      {section(L("Your message for me", "Ton message pour moi"), 4, <>
        {c.voice && !answerText(a, "free") ? null : answers(FREE, needsOf(c).words ? undefined : L("Nothing written yet.", "Rien d’écrit pour l’instant."))}
        {c.voice ? <div className="mt-4"><p className="mb-2 text-[0.9375rem] text-slate">{L("Your voice message", "Ton message vocal")}</p>{c.voice.url ? <audio controls preload="metadata" src={c.voice.url} className="w-full" aria-label={L("Your voice message", "Ton message vocal")} /> : <p>{L("Saved.", "Enregistré.")}</p>}</div> : null}</>)}
      {section(L("Photographs", "Les photos"), 5, a.photos.length ? (
        <ul className="grid grid-cols-2 gap-5 pb-2 sm:grid-cols-4">{a.photos.map((p, i) => <li key={p.id} className={`h-fit rounded-lg border border-sky bg-white p-2 shadow-md ${p.caption.length > 140 ? "col-span-full" : ["-rotate-2", "rotate-1", "rotate-2", "-rotate-1"][i % 4]}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- decrypted in the browser */}
          {c.thumbs[p.id] ? <img src={c.thumbs[p.id]} alt={p.caption || L(`Photograph ${i + 1}`, `Photo ${i + 1}`)} className="mx-auto aspect-square w-full max-w-sm rounded-sm object-cover" /> : <span className="block aspect-square bg-mist" />}
          {p.caption ? <span className="hand block whitespace-pre-wrap break-words pt-1.5 text-center text-xl">{p.caption}</span> : null}</li>)}</ul>
      ) : <p className="text-slate">{L("No photographs yet.", "Pas encore de photos.")}</p>)}
    </div>
  );
}
