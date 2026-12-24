"use client";
import { ENVELOPES, Envelope } from "@/components/envelope";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import { Card } from "./parts";

/** On the day, every page arrives in an envelope. This one is theirs. */
export function EnvelopePicker({ c, className = "" }: { c: Contribution; className?: string }) {
  const { L } = useLanguage();
  const a = c.answers!;
  return (
    <Card tone={2} done={!!a.envelope} className={className}>
      <div className="grid items-center gap-6 sm:grid-cols-[1fr_15rem] sm:gap-10">
        <fieldset>
          <legend className="font-display text-2xl font-semibold leading-tight sm:text-3xl">{L("Choose your envelope", "Choisis ton enveloppe")}</legend>
          <p className="mt-2">{L("On the big day, I’ll open your page like a letter. Which colour is yours?", "Le grand jour, j’ouvrirai ta page comme une lettre. Quelle couleur te ressemble ?")}</p>
          <div className="mt-5 grid w-fit grid-cols-4 gap-3">
            {ENVELOPES.map((e) => (
              <label key={e.key} title={L(e.en, e.fr)} className="relative grid size-14 cursor-pointer place-items-center rounded-full border-3 border-transparent hover:border-sky has-checked:border-raspberry has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-raspberry">
                <input type="radio" name="envelope" className="sr-only" aria-label={L(e.en, e.fr)} checked={a.envelope === e.key} onChange={() => c.update((s) => ({ ...s, envelope: e.key }))} />
                <span className="size-10 rounded-full border border-navy/15" style={{ background: `linear-gradient(135deg, ${e.flap} 50%, ${e.body} 50%)` }} />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mx-auto w-52 sm:w-full" aria-hidden="true">
          <Envelope colour={a.envelope} className="-rotate-2" />
          <p className="hand mt-2 break-words text-center text-navy">{a.fullName.trim() || c.info!.firstName}</p>
        </div>
      </div>
    </Card>
  );
}
