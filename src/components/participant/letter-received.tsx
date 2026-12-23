"use client";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import { formatDay } from "@/lib/dates";
import { Card } from "./parts";

/** Shown once the owner has marked the paper letter as arrived. */
export function LetterReceived({ c, className = "" }: { c: Contribution; className?: string }) {
  const { lang, L } = useLanguage();
  const { letterReceivedAt, revealAt, revealed, timezone } = c.info!;
  if (!letterReceivedAt) return null;
  const day = formatDay(letterReceivedAt, timezone, lang), reveal = formatDay(revealAt, timezone, lang);
  return (
    <Card tone={2} done className={className}>
      <h2 className="text-2xl sm:text-3xl">{L("Your letter has arrived!", "Ta lettre est bien arrivée !")}</h2>
      <p className="mt-2">{L(`It reached me and I noted it on ${day}. Thank you so much!${revealed ? "" : ` It’s staying sealed until ${reveal}.`}`, `Je l’ai bien reçue, c’est noté le ${day}. Merci beaucoup !${revealed ? "" : ` Elle reste fermée jusqu’au ${reveal}.`}`)}</p>
    </Card>
  );
}
