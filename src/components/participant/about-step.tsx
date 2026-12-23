"use client";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import { ABOUT, RELATIONSHIPS } from "@/lib/contribution";

export function AboutStep({ c }: { c: Contribution }) {
  const { L } = useLanguage();
  const a = c.answers!;
  const set = (key: "fullName" | "email" | "relationshipNote" | "whereMet" | "period") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    c.update((s) => ({ ...s, [key]: v }));
  };
  return (
    <div className="space-y-9">
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="block font-medium">{L("Your full name", "Ton nom complet")}<input className="field mt-2 font-normal" required autoComplete="name" value={a.fullName} onChange={set("fullName")} /></label>
        <label className="block font-medium">{L("Your email address", "Ton adresse e-mail")}<input className="field mt-2 font-normal" required type="email" autoComplete="email" value={a.email} onChange={set("email")} /></label>
      </div>
      <fieldset>
        <legend className="font-display text-[1.65rem] font-semibold leading-tight">{L("How do we know each other?", "Comment nous connaissons-nous ?")}</legend>
        <div className="mt-4 flex flex-wrap gap-2">
          {RELATIONSHIPS.map(([value, en, fr]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center border border-azure/50 px-4 has-checked:border-navy has-checked:bg-navy has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-raspberry">
              <input type="radio" name="relationship" value={value} className="sr-only" checked={a.relationship === value} onChange={() => c.update((s) => ({ ...s, relationship: value }))} />
              {L(en, fr)}
            </label>
          ))}
        </div>
        <label className="mt-5 block">{L("Or in your own words", "Ou avec tes mots")} <span className="text-slate">({L("optional", "facultatif")})</span>
          <input className="field mt-2" value={a.relationshipNote} onChange={set("relationshipNote")} /></label>
      </fieldset>
      {ABOUT.map((q) => {
        const key = q.key as "whereMet" | "period";
        return (
          <label key={key} className="block">
            <span className="block font-display text-[1.65rem] font-semibold leading-tight">{L(q.en, q.fr)}</span>
            {q.hint ? <span className="hand mt-1 block">{L(...q.hint)}</span> : null}
            <input className="field mt-3" value={a[key]} onChange={set(key)} />
          </label>
        );
      })}
    </div>
  );
}
