"use client";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language";
import { Notice, Postmark, Stamp } from "@/components/scrapbook";
import { api, explain } from "@/lib/client/api";
import type { Contribution, LetterChoice, LetterStatus } from "@/lib/client/useContribution";
import { formatDay } from "@/lib/dates";
import { LetterReceived } from "./letter-received";
import { Card } from "./parts";

export function LetterStep({ c }: { c: Contribution }) {
  const { lang, L } = useLanguage();
  const { choice, status } = c.letter;
  const received = !!c.info!.letterReceivedAt;
  const [address, setAddress] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [stored, setStored] = useState(true);
  const lastDay = formatDay(new Date(new Date(c.info!.deadline).getTime() - 1000), c.info!.timezone, lang);
  const reveal = formatDay(c.info!.revealAt, c.info!.timezone, lang);

  useEffect(() => {
    if (choice !== "yes" || !stored || received) return;
    let live = true;
    api<{ address: string }>("participant/address").then((r) => live && setAddress(r.address), (e) => live && setError(e));
    return () => { live = false; };
  }, [choice, stored, received]);

  async function save(next: { choice: LetterChoice; status: LetterStatus | null }) {
    setError(null);
    setStored(false);
    try { await c.setLetter(next); } catch (e) { setError(e); }
    setStored(true);
  }

  const choices: [LetterChoice, string][] = [
    ["yes", L("Yes, I would love to send a handwritten letter.", "Oui, j’aimerais beaucoup envoyer une lettre manuscrite.")],
    ["online", L("I would prefer to write my message directly online.", "Je préfère écrire mon message directement en ligne.")],
    ["undecided", L("I haven’t decided yet.", "Je n’ai pas encore décidé.")],
  ];
  const statuses: [LetterStatus, string][] = [
    ["planning", L("I am planning to send it.", "Je compte l’envoyer.")],
    ["sent", L("I have sent it.", "Je l’ai envoyée.")],
    ["unsure", L("I am not sure yet.", "Je ne sais pas encore.")],
  ];

  if (received) return <LetterReceived c={c} />;
  return (
    <div className="space-y-8">
      <Card tone={0} done={!!choice}><Options legend={L("Your choice", "Ton choix")} name="letter" options={choices} value={choice} onPick={(v) => save({ choice: v, status: v === "yes" ? (status ?? "planning") : null })} /></Card>
      {error ? <Notice tone="error">{explain(error, L)}</Notice> : null}

      {choice === "yes" ? (
        <>
          <div className="border border-sky rounded-xl bg-mist p-5 shadow-md sm:-rotate-1 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <p className="max-w-[13rem] border-2 border-raspberry p-3 font-medium leading-snug text-raspberry">{L(`Please do not open before ${reveal}`, `Merci de ne pas ouvrir avant le ${reveal}`)}</p>
              <div className="flex"><Postmark className="hidden w-32 sm:block" /><Stamp className="w-14" /></div>
            </div>
            <address className="ml-auto mt-8 min-h-24 w-fit whitespace-pre-line font-display text-2xl not-italic leading-snug sm:mr-8">{address || (error ? "" : "…")}</address>
          </div>
          <Card tone={1} className="space-y-4">
            <p>{L("Write anything you want: a personal message, a memory, a story, some advice or simply a little note. Your letter will be included in the printed memory book.", "Écris ce que tu veux : un message, un souvenir, une histoire, un conseil ou juste un petit mot. Ta lettre aura sa place dans le livre imprimé.")}</p>
            <p>{L(`Try to post it about four weeks before ${lastDay}, so it arrives in time for the book.`, `Si possible, poste-la environ quatre semaines avant le ${lastDay}, pour qu’elle arrive à temps pour le livre.`)}</p>
            <p>{L("Please ", "Merci de ")}<strong>{L("seal the envelope", "bien fermer l’enveloppe")}</strong>{L(` and write “Please do not open before ${reveal}” on it. This website hides what you type here from me, but it can’t stop me opening an envelope. That sentence is what keeps the surprise.`, ` et d’écrire dessus « Merci de ne pas ouvrir avant le ${reveal} ». Ce site me cache ce que tu écris ici, mais il ne peut pas m’empêcher d’ouvrir une enveloppe. C’est cette phrase qui garde la surprise.`)}</p>
          </Card>
          <Card tone={2} done={status === "sent"}><Options legend={L("Would you like to let me know when you’ve sent it?", "Tu veux me dire quand tu l’auras envoyée ?")} name="letter-status" options={statuses} value={status} onPick={(v) => save({ choice: "yes", status: v })} /></Card>
        </>
      ) : null}
      {choice === "online" ? <p className="text-center">{L("Perfect. Your message goes on the next page.", "Parfait. Ton message, c’est à la page suivante.")}</p> : null}
      {choice === "undecided" ? <p className="text-center">{L("No rush, you can come back and choose until the deadline. Meanwhile, leave me a few words on the next page.", "Rien ne presse, tu peux revenir choisir jusqu’à la date limite. En attendant, laisse-moi quelques mots à la page suivante.")}</p> : null}
    </div>
  );
}

function Options<T extends string>({ legend, name, options, value, onPick }: { legend: string; name: string; options: [T, string][]; value: T | null; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="font-display text-[1.45rem] sm:text-[1.65rem] font-semibold leading-tight">{legend}</legend>
      <div className="mt-4 space-y-3">
        {options.map(([v, label]) => (
          <label key={v} className="flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border-2 border-sky px-4 py-3 hover:bg-mist has-checked:border-raspberry has-checked:bg-[#fff3f7] has-checked:font-medium">
            <input type="radio" name={name} className="size-5 shrink-0 accent-raspberry" checked={value === v} onChange={() => onPick(v)} />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
