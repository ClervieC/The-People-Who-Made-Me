"use client";
import { useState } from "react";
import { useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { explain } from "@/lib/client/api";
import type { Contribution } from "@/lib/client/useContribution";
import { Card } from "./parts";

/** Only for the people the owner picked. Unlike everything else here, she reads the answer right away. */
export function PartyQuestion({ c, className = "" }: { c: Contribution; className?: string }) {
  const { L } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const poll = c.poll;
  if (!poll) return null;
  const options = [["january", L("In January 2028", "En janvier 2028")], ["summer", L("In summer 2028", "En été 2028")]] as const;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await c.sendPoll(); } catch (err) { setError(err); }
    setBusy(false);
  }
  return (
    <Card tone={1} done={poll.sent} className={className}>
      <form onSubmit={send}>
        <fieldset>
          <legend className="font-display text-[1.45rem] font-semibold leading-tight sm:text-[1.65rem]">{L("Would you rather celebrate my 30th in January or in summer?", "Tu préfères fêter mes 30 ans en janvier ou en été ?")}</legend>
          <p className="mt-2 text-slate">{L(`${c.info!.ownerName} sees this answer right away, to plan the party. The rest of your page stays sealed.`, `${c.info!.ownerName} voit cette réponse tout de suite, pour organiser la fête. Le reste de ta page reste scellé.`)}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{options.map(([v, label]) => (
            <label key={v} className="flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border-2 border-sky px-4 py-3 hover:bg-mist has-checked:border-raspberry has-checked:bg-[#fff3f7] has-checked:font-medium">
              <input type="radio" name="party" className="size-5 shrink-0 accent-raspberry" checked={poll.choice === v} onChange={() => c.editPoll({ choice: v })} />{label}</label>))}</div>
        </fieldset>
        <label className="mt-6 block font-medium">{L("What could we do? Any ideas are welcome.", "Qu’est-ce qu’on pourrait faire ? Toutes les idées sont bonnes.")}
          <textarea className="ruled mt-3 font-normal" value={poll.ideas} onChange={(e) => c.editPoll({ ideas: e.target.value })} /></label>
        {error ? <div className="mt-4"><Notice tone="error">{explain(error, L)}</Notice></div> : null}
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button className="btn btn-main" disabled={busy || poll.sent || !(poll.choice || poll.ideas.trim())}>{L("Send my answer", "Envoyer ma réponse")}</button>
          <span role="status">{poll.sent ? L("Thank you, got it! You can change it any time.", "Merci, c’est noté ! Tu peux changer d’avis quand tu veux.") : ""}</span>
        </div>
      </form>
    </Card>
  );
}
