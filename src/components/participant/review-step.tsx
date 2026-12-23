"use client";
import { useState } from "react";
import { z } from "zod";
import { useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { explain } from "@/lib/client/api";
import type { Contribution } from "@/lib/client/useContribution";
import { ABOUT, FREE, MEMORIES, MESSAGE, type Question, answerText, relationshipLabel } from "@/lib/contribution";

export function ReviewStep({ c, locked, go, onDone }: { c: Contribution; locked: boolean; go: (step: number) => void; onDone: () => void }) {
  const { lang, L } = useLanguage();
  const a = c.answers!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const noName = !a.fullName.trim();
  const badEmail = !z.email().safeParse(a.email.trim()).success;
  const onePhoto = a.photos.length === 1;
  const written = [...MEMORIES, ...MESSAGE, ...FREE].some((q) => answerText(a, q.key)) || !!c.voice;

  async function finish() {
    setBusy(true);
    setError(null);
    try { await c.submit(); onDone(); } catch (e) { setError(e); } finally { setBusy(false); }
  }

  const answers = (questions: Question[]) => {
    const filled = questions.filter((q) => answerText(a, q.key));
    if (!filled.length) return <p className="text-umber">{L("Nothing here, and that’s fine.", "Rien ici, et c’est très bien.")}</p>;
    return <dl className="space-y-5">{filled.map((q) => <div key={q.key}><dt className="text-[0.9375rem] text-umber">{L(q.en, q.fr)}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{answerText(a, q.key)}</dd></div>)}</dl>;
  };
  const letter = { yes: { planning: L("You plan to send a letter.", "Tu comptes envoyer une lettre."), sent: L("Your letter is on its way.", "Ta lettre est en route."), unsure: L("You’d like to send a letter, but aren’t sure yet.", "Tu aimerais envoyer une lettre, sans certitude.") }[c.letter.status ?? "planning"],
    online: L("You’re writing online only.", "Tu écris uniquement en ligne."), undecided: L("You haven’t decided about a letter yet.", "Tu n’as pas encore décidé pour la lettre."), none: L("You haven’t said whether you’ll send a letter.", "Tu n’as pas indiqué si tu enverras une lettre.") }[c.letter.choice ?? "none"];

  const section = (title: string, step: number, content: React.ReactNode) => (
    <section className="border-t border-sand py-7">
      <div className="mb-4 flex items-baseline justify-between"><h2 className="text-3xl">{title}</h2>
        {!locked ? <button className="link min-h-11" onClick={() => go(step)} aria-label={`${L("Edit", "Modifier")}: ${title}`}>{L("Edit", "Modifier")}</button> : null}</div>
      {content}
    </section>
  );

  return (
    <div>
      {section(L("A little about you", "Un peu de toi"), 0, <>
        <p className="font-medium">{a.fullName || "—"}</p><p>{a.email}</p>
        <p>{[relationshipLabel(a.relationship, lang), a.relationshipNote].filter(Boolean).join(" · ")}</p>
        <div className="mt-4">{ABOUT.some((q) => answerText(a, q.key)) ? answers(ABOUT) : null}</div></>)}
      {section(L("Our memories", "Nos souvenirs"), 1, answers(MEMORIES))}
      {section(L("A message for me", "Un message pour moi"), 2, answers(MESSAGE))}
      {section(L("A blank page", "Une page libre"), 3, <>
        {c.voice && !answerText(a, "free") ? null : answers(FREE)}
        {c.voice ? <div className="mt-4"><p className="mb-2 text-[0.9375rem] text-umber">{L("Your voice message", "Ton message vocal")}</p>{c.voice.url ? <audio controls preload="metadata" src={c.voice.url} className="w-full" aria-label={L("Your voice message", "Ton message vocal")} /> : <p>{L("Saved.", "Enregistré.")}</p>}</div> : null}</>)}
      {section(L("Photographs", "Les photos"), 4, a.photos.length ? (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">{a.photos.map((p, i) => <li key={p.id} className="bg-white p-1.5 shadow">
          {/* eslint-disable-next-line @next/next/no-img-element -- decrypted in the browser */}
          {c.thumbs[p.id] ? <img src={c.thumbs[p.id]} alt={p.caption || L(`Photograph ${i + 1}`, `Photo ${i + 1}`)} className="aspect-square w-full object-cover" /> : null}
          {p.caption ? <span className="block break-words pt-1 text-sm">{p.caption}</span> : null}</li>)}</ul>
      ) : <p className="text-umber">{L("No photographs yet.", "Pas encore de photos.")}</p>)}
      {section(L("A handwritten letter", "Une lettre manuscrite"), 5, <p>{letter}</p>)}

      {!locked ? (
        <div className="space-y-4 border-t border-sand pt-8">
          {noName || badEmail ? <Notice tone="error">{L("Please add your name and a valid email address in the first section.", "Ajoute ton nom et une adresse e-mail valide dans la première section.")}</Notice> : null}
          {onePhoto ? <Notice tone="error">{L("Please add at least one more photograph, or remove the one you added.", "Ajoute au moins une autre photo, ou retire celle que tu as ajoutée.")}</Notice> : null}
          {!a.photos.length ? <Notice>{L("There are no photographs yet. If you have two or more to share, they’d make the book.", "Il n’y a pas encore de photos. Si tu en as au moins deux à partager, elles feront le bonheur du livre.")}</Notice> : null}
          {!written && c.letter.choice !== "yes" ? <Notice>{L("You haven’t written anything yet. Even one line would mean a lot.", "Tu n’as encore rien écrit. Même une ligne compterait beaucoup.")}</Notice> : null}
          {error ? <Notice tone="error">{explain(error, L)}</Notice> : null}
          <button className="btn btn-main w-full text-lg sm:w-auto" disabled={busy || noName || badEmail || onePhoto} onClick={finish}>
            {L("I’ve finished", "J’ai fini")}</button>
          <p className="text-[0.9375rem] text-umber">{c.submittedAt ? L("You’ve already told me you’ve finished. Anything you change here is saved by itself.", "Tu m’as déjà dit que tu avais fini. Ce que tu modifies ici s’enregistre tout seul.") : L("Your pages join the book. You can still come back and change everything until the deadline.", "Tes pages rejoignent le livre. Tu pourras encore revenir et tout modifier jusqu’à la date limite.")}</p>
        </div>
      ) : null}
    </div>
  );
}
