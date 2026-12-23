"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/brand";
import { LanguageSwitch, useLanguage } from "@/components/language";
import { Confetti, Notice } from "@/components/scrapbook";
import { ApiFailure, explain } from "@/lib/client/api";
import { type Contribution, useContribution } from "@/lib/client/useContribution";
import { FREE, MEMORIES, MESSAGE } from "@/lib/contribution";
import { formatDay } from "@/lib/dates";
import { AboutStep } from "./about-step";
import { LetterStep } from "./letter-step";
import { PhotosStep } from "./photos-step";
import { QuestionList } from "./questions";
import { VoiceMessage } from "./voice";
import { ReviewStep } from "./review-step";

export function Contribute() {
  const { lang, L } = useLanguage();
  const c = useContribution();
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [step, finished]);

  const go = (next: number) => {
    moved.current = true;
    void c.flush().catch(() => {});
    setFinished(false);
    setStep(next);
  };

  const steps = [
    { name: L("You", "Toi"), title: L("A little about you", "Un peu de toi"), intro: L("Just enough to place you in the story.", "Juste de quoi te situer dans l’histoire.") },
    { name: L("Memories", "Souvenirs"), title: L("Our memories", "Nos souvenirs"), intro: L("Answer the ones that make you smile and skip the rest.", "Réponds à celles qui te font sourire, passe les autres.") },
    { name: L("Message", "Message"), title: L("A message for me", "Un message pour moi"), intro: L("A line is lovely. Three pages are lovely too.", "Une ligne, c’est parfait. Trois pages aussi.") },
    { name: L("Blank page", "Page libre"), title: L("A blank page", "Une page libre"), intro: L("No question this time. A story, a poem, a recipe, a terrible joke: it’s all yours. You can also leave a voice message, just below.", "Pas de question cette fois. Une histoire, un poème, une recette, une blague nulle : elle est toute à toi. Tu peux aussi laisser un message vocal, juste en dessous.") },
    { name: L("Photos", "Photos"), title: L("Photographs", "Les photos"), intro: L("Between 2 and 10. Blurry ones are very welcome.", "Entre 2 et 10. Les floues sont les bienvenues.") },
    { name: L("Letter", "Lettre"), title: L("A handwritten letter", "Une lettre manuscrite"), intro: L("Would you like to send a handwritten letter as part of your contribution?", "Aimerais-tu envoyer une lettre manuscrite avec ta contribution ?") },
    { name: L("Review", "Relecture"), title: L("One last look", "Un dernier regard"), intro: L("Read it over, change what you like, then press “I’ve finished”.", "Relis, change ce que tu veux, puis clique sur « J’ai fini ».") },
  ];

  if (c.loadError) {
    const lost = c.loadError instanceof ApiFailure && c.loadError.code === "NO_SESSION";
    return (
      <Frame>
        <div className="sheet mx-auto max-w-xl p-6 sm:p-10">
          <h1 className="text-4xl">{L("We couldn’t open your page", "Impossible d’ouvrir ta page")}</h1>
          <div className="mt-5"><Notice tone="error">{explain(c.loadError, L)}</Notice></div>
          <div className="mt-6">{lost ? <Link href="/i" className="btn btn-main">{L("Confirm my email", "Confirmer mon e-mail")}</Link>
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
  const current = locked ? last : step;

  if (finished) {
    return (
      <Frame>
        <Confetti />
        <div className="sheet settle mx-auto max-w-2xl p-7 sm:p-14">
          <p className="hand">{L("Tucked safely between the pages", "Bien rangé entre les pages")}</p>
          <h1 ref={top} tabIndex={-1} className="mt-2 text-5xl outline-none">{L(`Thank you, ${c.info.firstName}.`, `Merci, ${c.info.firstName}.`)}</h1>
          <p className="mt-6">{L(
            `Your contribution is in the book and sealed. ${c.info.ownerName} will see that you’ve taken part, but not a word of what you wrote.`,
            `Ta contribution est dans le livre, bien scellée. ${c.info.ownerName} verra que tu as participé, mais pas un mot de ce que tu as écrit.`)}</p>
          <p className="mt-4">{L(`Thought of something else? Come back whenever you like and change anything until ${lastDay}.`, `Autre chose te revient ? Reviens quand tu veux et modifie ce que tu veux jusqu’au ${lastDay}.`)}</p>
          {c.letter.choice === "yes" && c.letter.status !== "sent" ? <p className="mt-4">{L("Once your letter is in the post, come back and mark it as sent.", "Une fois ta lettre postée, reviens l’indiquer comme envoyée.")}</p> : null}
          <button className="btn btn-quiet mt-8" onClick={() => go(last)}>{L("Go back to my page", "Revenir à ma page")}</button>
        </div>
      </Frame>
    );
  }

  return (
    <Frame>
      {!locked ? (
        <nav aria-label={L("Sections", "Étapes")}>
          <p className="mb-2 font-medium sm:hidden">{L(`Step ${step + 1} of ${steps.length}`, `Étape ${step + 1} sur ${steps.length}`)}</p>
          <ol className="grid grid-cols-7 gap-1">
            {steps.map((s, i) => (
              <li key={s.name}>
                <button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined} aria-label={`${i + 1}. ${s.title}`}
                  className={`block min-h-11 w-full border-t-[6px] pt-2 text-left text-[0.9375rem] ${i === step ? "border-raspberry font-semibold" : i < step ? "border-azure" : "border-sky text-slate"}`}>
                  <span className="hidden sm:inline">{s.name}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      ) : <Notice>{L("The deadline has passed. Your pages are sealed and can’t be changed any more, but you can read them here.", "La date limite est passée. Tes pages sont scellées et ne peuvent plus être modifiées, mais tu peux les relire ici.")}</Notice>}

      <article className="sheet mt-4 px-5 py-8 sm:px-12 sm:py-12">
        <h1 ref={top} tabIndex={-1} className="text-[clamp(2.5rem,7vw,3.75rem)] outline-none">{locked ? L("Your pages", "Tes pages") : steps[current].title}</h1>
        {!locked ? <p className="mt-3 max-w-xl text-lg">{steps[current].intro}</p> : null}
        <div className="mt-10">
          {current === 0 ? <AboutStep c={c} /> : null}
          {current === 1 ? <QuestionList c={c} questions={MEMORIES} /> : null}
          {current === 2 ? <QuestionList c={c} questions={MESSAGE} /> : null}
          {current === 3 ? <><QuestionList c={c} questions={FREE} /><VoiceMessage c={c} /></> : null}
          {current === 4 ? <PhotosStep c={c} /> : null}
          {current === 5 ? <LetterStep c={c} /> : null}
          {current === last ? <ReviewStep c={c} locked={locked} go={go} onDone={() => { moved.current = true; setFinished(true); }} /> : null}
        </div>
      </article>

      {!locked ? (
        <div className="sticky bottom-0 z-10 mt-4 border-t border-sky bg-white px-1 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <button className="btn btn-quiet" onClick={() => go(step - 1)} disabled={step === 0}>{L("Back", "Retour")}</button>
            <SaveStatus c={c} lastDay={lastDay} />
            {step < last ? <button className="btn btn-main" onClick={() => go(step + 1)}>{L("Next", "Suivant")}</button> : <span className="w-20" />}
          </div>
        </div>
      ) : null}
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
      {c.saveError instanceof ApiFailure && c.saveError.code === "NO_SESSION" ? <> <Link className="link" href="/i">{L("Open", "Ouvrir")}</Link></> : null}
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
