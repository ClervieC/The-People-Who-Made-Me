"use client";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import { STEP, needsOf } from "./needs";
import { Card } from "./parts";

/** The must-haves that aren't there yet, with a way straight to each. */
export function Missing({ c, go, className = "" }: { c: Contribution; go: (step: number) => void; className?: string }) {
  const { L } = useLanguage();
  const needs = needsOf(c), n = c.answers!.photos.length;
  if (needs.all) return null;
  const jump = (step: number, label: string) => <button className="btn btn-quiet" onClick={() => go(step)}>{label}</button>;
  return (
    <Card tone={0} className={`text-left ${className}`}>
      <h2 className="text-2xl sm:text-3xl">{L("Almost there! The book still needs…", "Presque fini ! Il manque encore au livre…")}</h2>
      <ul className="mt-4 space-y-6">
        {needs.words ? null : <li><p className="font-medium">{L("A message from you: a handwritten letter, or some words on the blank page.", "Un message de toi : une lettre manuscrite, ou quelques mots sur la page libre.")}</p>
          <div className="mt-3 flex flex-wrap gap-3">{jump(STEP.blank, L("Write it here", "L’écrire ici"))}{jump(STEP.letter, L("Send a letter", "Envoyer une lettre"))}</div></li>}
        {needs.photos ? null : <li><p className="font-medium">{n ? L("One more photograph: two is the minimum.", "Encore une photo : il en faut au moins deux.") : L("At least two photographs.", "Au moins deux photos.")}</p>
          <div className="mt-3">{jump(STEP.photos, L("Add photographs", "Ajouter des photos"))}</div></li>}
      </ul>
    </Card>
  );
}
