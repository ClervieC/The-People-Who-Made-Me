"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/brand";
import { LanguageSwitch, useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, explain } from "@/lib/client/api";
import { type Contribution, useContribution } from "@/lib/client/useContribution";
import { ABOUT, FREE, MEMORIES, MESSAGE, type Question, answerText } from "@/lib/contribution";
import { formatDay } from "@/lib/dates";
import { AboutStep } from "./about-step";
import { LetterReceived } from "./letter-received";
import { PartyQuestion } from "./party-question";
import { LetterStep } from "./letter-step";
import { STEP, needsOf } from "./needs";
import { Banner } from "./parts";
import { PhotosStep } from "./photos-step";
import { QuestionList } from "./questions";
import { Recap } from "./recap";
import { VoiceMessage } from "./voice";
import { ReviewStep } from "./review-step";
import { Summary } from "./summary";

export function Contribute() {
  const { lang, L } = useLanguage();
  const c = useContribution();
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [step, editing]);

  const go = (next: number) => {
    moved.current = true;
    void c.flush().catch(() => {});
    setEditing(true);
    setJustFinished(false);
    setStep(next);
  };

  const needs = c.answers ? needsOf(c) : null;
  const steps = [
    { name: L("You", "Toi"), title: L("A little about you", "Un peu de toi"), intro: L("Just enough to place you in the story.", "Juste de quoi te situer dans l’histoire.") },
    { name: L("Memories", "Souvenirs"), title: L("Our memories", "Nos souvenirs"), intro: L("Answer the ones that make you smile and skip the rest.", "Réponds à celles qui te font sourire, passe les autres.") },
    { name: L("Questions", "Questions"), title: L("A few questions for you", "Quelques questions pour toi"), intro: L("Answer the ones you like. Your message for me comes a little later.", "Réponds à celles qui te plaisent. Ton message pour moi, c’est un peu plus loin.") },
    { name: L("Letter", "Lettre"), title: L("A handwritten letter", "Une lettre manuscrite"), intro: c.info?.letterReceivedAt ? L("It travelled all the way here.", "Elle a fait tout le chemin jusqu’ici.") : L("A letter by post, or a few words on the next page: I need at least one of the two for the book. Both is even better!", "Une lettre par la poste, ou quelques mots à la page suivante : il me faut au moins l’un des deux pour le livre. Les deux, c’est encore mieux !") },
    { name: L("Message", "Message"), title: L("Your message for me", "Ton message pour moi"), intro: needs?.letter
      ? L("Your letter already counts, so this page is a bonus. A story, a poem, a recipe, a terrible joke: it’s all yours. You can also leave a voice message, just below.", "Ta lettre compte déjà, cette page est donc un bonus. Une histoire, un poème, une recette, une blague nulle : elle est toute à toi. Tu peux aussi laisser un message vocal, juste en dessous.")
      : L("This is the page I need for the book, since you’re not sending a letter. A story, a poem, a recipe, a terrible joke: it’s all yours. You can add a voice message too, just below.", "Sans lettre, c’est la page qu’il me faut absolument pour le livre. Une histoire, un poème, une recette, une blague nulle : elle est toute à toi. Tu peux aussi ajouter un message vocal, juste en dessous.") },
    { name: L("Photos", "Photos"), title: L("Photographs", "Les photos"), intro: L("I need at least 2 for the book, and up to 10. Blurry ones are very welcome.", "Il m’en faut au moins 2 pour le livre, et jusqu’à 10. Les floues sont les bienvenues.") },
    { name: L("Review", "Relecture"), title: L("One last look", "Un dernier regard"), intro: L("Read it over, change what you like, then press “I’ve finished”.", "Relis, change ce que tu veux, puis clique sur « J’ai fini ».") },
  ];

  if (c.loadError) {
    const lost = c.loadError instanceof ApiFailure && c.loadError.code === "NO_SESSION";
    return (
      <Frame>
        <div className="sheet mx-auto max-w-xl p-6 sm:p-10">
          <h1 className="text-4xl">{L("We couldn’t open your page", "Impossible d’ouvrir ta page")}</h1>
          <div className="mt-5"><Notice tone="error">{explain(c.loadError, L)}</Notice></div>
          <div className="mt-6">{lost ? <Link href="/" className="btn btn-main">{L("Enter my email", "Entrer mon e-mail")}</Link>
            : <button className="btn btn-main" onClick={() => location.reload()}>{L("Try again", "Réessayer")}</button>}</div>
        </div>
      </Frame>
    );
  }
  if (!c.answers || !c.info) {
    return <Frame><div className="sheet min-h-[70vh] p-6 sm:p-12" role="status">{L("Unlocking your page…", "Ouverture de ta page…")}</div></Frame>;
  }

  const lastDay = formatDay(new Date(new Date(c.info.deadline).getTime() - 1000), c.info.timezone, lang);
  const locked = c.info.locked || (c.saveError instanceof ApiFailure && c.saveError.code === "DEADLINE_PASSED");
  const last = steps.length - 1;
  // Someone who has finished comes back to a summary, not to the form.
  const recap = !locked && !editing && !!c.submittedAt;
  const a = c.answers;
  const has = (questions: Question[]) => questions.some((q) => answerText(a, q.key));
  const filled = [!!a.relationship || has(ABOUT), has(MEMORIES), has(MESSAGE), !!c.letter.choice || !!c.info.letterReceivedAt, has(FREE) || !!c.voice, a.photos.length > 1, !!c.submittedAt];

  if (locked) {
    return (
      <Frame>
        <Notice>{L("The deadline has passed. Your pages are sealed and can’t be changed any more, but you can read them here.", "La date limite est passée. Tes pages sont scellées et ne peuvent plus être modifiées, mais tu peux les relire ici.")}</Notice>
        <article className="mt-5 space-y-8"><Banner tone={0} art={6}><h1 className="text-[clamp(2.1rem,7vw,3.5rem)]">{L("Your pages", "Tes pages")}</h1></Banner><LetterReceived c={c} /><PartyQuestion c={c} /><Summary c={c} /></article>
      </Frame>
    );
  }
  if (recap) return <Frame><article><Recap c={c} go={go} justFinished={justFinished} lastDay={lastDay} heading={top} /></article></Frame>;

  return (
    <Frame>
      <nav aria-label={L("Sections", "Étapes")}>
        {c.submittedAt ? <button className="link min-h-11" onClick={() => { moved.current = true; void c.flush().catch(() => {}); setEditing(false); }}>{L("Back to my summary", "Revenir à mon résumé")}</button> : null}
        <p className="mb-1 font-medium sm:hidden">{L(`Step ${step + 1} of ${steps.length}`, `Étape ${step + 1} sur ${steps.length}`)}</p>
        <ol className="relative grid grid-cols-7">
          <li aria-hidden="true" className="absolute inset-x-[7%] top-[1.3rem] h-1 rounded-full bg-sky" />
          {steps.map((s, i) => (
            <li key={s.name} className="relative">
              <button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined} aria-label={`${i + 1}. ${s.title}`}
                className={`flex min-h-11 w-full flex-col items-center gap-1 pt-1 text-[0.9375rem] ${i === step ? "font-semibold" : "text-slate hover:text-navy"}`}>
                <span className={`grid size-9 place-items-center rounded-full border-[3px] font-display font-semibold ${i === step ? "border-raspberry bg-raspberry text-white" : filled[i] ? "border-ocean bg-ocean text-white" : "border-sky bg-white"}`}>{filled[i] && i !== step ? "✓" : i + 1}</span>
                <span className="hidden sm:inline">{s.name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <article className="mt-5 space-y-8">
        <Banner tone={step + 1} art={step}>
          <h1 ref={top} tabIndex={-1} className="text-[clamp(2.1rem,7vw,3.5rem)] outline-none">{steps[step].title}</h1>
          <p className="mt-2 max-w-lg sm:text-lg">{steps[step].intro}</p>
        </Banner>
        {step === 0 ? <><LetterReceived c={c} /><PartyQuestion c={c} /></> : null}
        {step === 0 ? <AboutStep c={c} /> : null}
        {step === 1 ? <QuestionList c={c} questions={MEMORIES} /> : null}
        {step === 2 ? <QuestionList c={c} questions={MESSAGE} /> : null}
        {step === STEP.blank ? <><QuestionList c={c} questions={FREE} /><VoiceMessage c={c} /></> : null}
        {step === STEP.photos ? <PhotosStep c={c} /> : null}
        {step === STEP.letter ? <LetterStep c={c} /> : null}
        {step === last ? <PartyQuestion c={c} /> : null}
        {step === last ? <ReviewStep c={c} go={go} onDone={() => { moved.current = true; setJustFinished(true); setEditing(false); }} /> : null}
      </article>

      <div className="sticky bottom-0 z-10 mt-6 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3 rounded-full border border-sky bg-white p-1.5 shadow-lg">
          <button className="btn btn-quiet" onClick={() => go(step - 1)} disabled={step === 0}>{L("Back", "Retour")}</button>
          <SaveStatus c={c} lastDay={lastDay} />
          {step < last ? <button className="btn btn-main" onClick={() => go(step + 1)}>{L("Next", "Suivant")}</button> : <span className="w-20" />}
        </div>
      </div>
    </Frame>
  );
}

function SaveStatus({ c, lastDay }: { c: Contribution; lastDay: string }) {
  const { L } = useLanguage();
  const text = {
    idle: L(`Open until ${lastDay}`, `Ouvert jusqu’au ${lastDay}`),
    waiting: L("Saving…", "Enregistrement…"),
    saving: L("Saving…", "Enregistrement…"),
    saved: L("Saved", "Enregistré"),
    error: "",
  }[c.save];
  return (
    <div role="status" className={`text-center text-[0.9375rem] leading-snug ${c.save === "error" ? "text-raspberry" : "text-slate"}`}>
      {c.save === "error" ? explain(c.saveError, L) : text}
      {c.saveError instanceof ApiFailure && c.saveError.code === "CHANGED_ELSEWHERE" ? <> <button className="link" onClick={() => location.reload()}>{L("Reload", "Recharger")}</button></> : null}
      {c.saveError instanceof ApiFailure && c.saveError.code === "NO_SESSION" ? <> <Link className="link" href="/">{L("Open", "Ouvrir")}</Link></> : null}
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-8">
      <header className="flex items-center justify-between py-4"><Brand /><LanguageSwitch /></header>
      <main className="pb-6">{children}</main>
    </div>
  );
}
