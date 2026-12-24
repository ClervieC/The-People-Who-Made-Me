"use client";
import { type Ref, useState } from "react";
import { useLanguage } from "@/components/language";
import { Confetti, Notice } from "@/components/scrapbook";
import { explain } from "@/lib/client/api";
import type { Contribution, LetterStatus } from "@/lib/client/useContribution";
import { LetterReceived } from "./letter-received";
import { Missing } from "./missing";
import { STEP } from "./needs";
import { Banner, Card } from "./parts";
import { PartyQuestion } from "./party-question";
import { Summary } from "./summary";

/** What people see once they've finished, and every time they come back. */
export function Recap({ c, go, justFinished, lastDay, heading }: { c: Contribution; go: (step: number) => void; justFinished: boolean; lastDay: string; heading: Ref<HTMLHeadingElement> }) {
  const { L } = useLanguage();
  const name = c.info!.firstName, owner = c.info!.ownerName;
  return (
    <>
      {justFinished ? <Confetti /> : null}
      <Banner tone={0} art={6}>
        <p className="hand">{justFinished ? L("Tucked safely between the pages", "Bien rangé entre les pages") : L("Your page is in the book", "Ta page est dans le livre")}</p>
        <h1 ref={heading} tabIndex={-1} className="mt-1 text-[clamp(2.1rem,7vw,3.5rem)] outline-none">{justFinished ? L(`Thank you, ${name}.`, `Merci, ${name}.`) : L(`Welcome back, ${name}!`, `Te revoilà, ${name} !`)}</h1>
        <button className="btn btn-main mt-5 text-lg" onClick={() => go(0)}>{L("Edit my page", "Modifier ma page")}</button>
      </Banner>
      <p className="mx-auto max-w-2xl px-2 py-7 text-center">{L(
        `${owner} will see that you’ve taken part, but won’t read a word before the reveal. You can change anything until ${lastDay}.`,
        `${owner} verra que tu as participé, mais ne lira pas un mot avant la découverte. Tu peux tout modifier jusqu’au ${lastDay}.`)}</p>
      <Missing c={c} go={go} className="mb-6" />
      {c.info!.letterReceivedAt ? <LetterReceived c={c} className="mb-6" /> : c.letter.choice === "yes" ? <LetterSent c={c} onAddress={() => go(STEP.letter)} /> : null}
      <PartyQuestion c={c} className="mb-6" />
      <Summary c={c} go={go} />
    </>
  );
}

function LetterSent({ c, onAddress }: { c: Contribution; onAddress: () => void }) {
  const { L } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const sent = c.letter.status === "sent";
  async function mark(status: LetterStatus) {
    setBusy(true);
    setError(null);
    try { await c.setLetter({ choice: "yes", status }); } catch (e) { setError(e); }
    setBusy(false);
  }
  return (
    <Card tone={2} done={sent} className="mb-6">
      <div role="status">
        <h2 className="text-2xl sm:text-3xl">{sent ? L("Your letter is on its way!", "Ta lettre est en route !") : L("Have you posted your letter?", "Ta lettre est partie ?")}</h2>
        <p className="mt-2">{sent ? L("Thank you. I’ll keep it sealed until the big day.", "Merci ! Je la garderai fermée jusqu’au grand jour.") : L("Let me know once it’s in the post, so I can look out for it.", "Dis-le-moi une fois qu’elle est postée, pour que je guette la boîte aux lettres.")}</p>
      </div>
      {error ? <div className="mt-4"><Notice tone="error">{explain(error, L)}</Notice></div> : null}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        {sent ? <button className="link min-h-11" disabled={busy} onClick={() => mark("planning")}>{L("Not sent after all", "Finalement, pas encore envoyée")}</button> : <>
          <button className="btn btn-main" disabled={busy} onClick={() => mark("sent")}>{L("It’s in the post!", "C’est envoyé !")}</button>
          <button className="link min-h-11" onClick={onAddress}>{L("See the address", "Voir l’adresse")}</button></>}
      </div>
    </Card>
  );
}
