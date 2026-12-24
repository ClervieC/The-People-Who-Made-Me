"use client";
import { useState } from "react";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import { type Question, answerText, asked } from "@/lib/contribution";
import { Card } from "./parts";

export function QuestionList({ c, questions }: { c: Contribution; questions: Question[] }) {
  const { L } = useLanguage();
  const a = c.answers!;
  const [list] = useState(() => asked(questions, a)); // Fixed on arrival, so a field never vanishes while someone is editing it.
  return (
    <div className="space-y-8">
      {list.map((q, n) => {
        const done = !!answerText(a, q.key);
        const label = <span className="block max-w-2xl font-display text-[1.45rem] sm:text-[1.65rem] font-semibold leading-tight">{L(q.en, q.fr)}</span>;
        const hint = q.hint ? <span className="hand mt-2 block">{L(...q.hint)}</span> : null;
        if (q.key === "threeWords") {
          return (
            <Card key={q.key} tone={n} done={done}><fieldset>
              <legend>{label}</legend>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {a.threeWords.map((word, i) => (
                  <input key={i} className={`field rounded-full text-center font-display text-xl ${["bg-[#fff3f7]", "bg-mist", "bg-[#fffaeb]"][i]}`}
                    aria-label={L(`Word ${i + 1}`, `Mot ${i + 1}`)} placeholder={String(i + 1)} value={word}
                    onChange={(e) => { const v = e.target.value; c.update((s) => ({ ...s, threeWords: s.threeWords.map((w, j) => (j === i ? v : w)) as [string, string, string] })); }} />
                ))}
              </div>
            </fieldset></Card>
          );
        }
        const key = q.key;
        return (
          <Card key={key} tone={n} done={done}><label className="block">
            {label}{hint}
            <textarea className={`ruled mt-4 ${key === "free" ? "ruled-page" : ""}`} placeholder={L("Write here…", "Écris ici…")} value={a[key]} onInput={grow} ref={(el) => { if (el) fit(el); }}
              onChange={(e) => { const v = e.target.value; c.update((s) => ({ ...s, [key]: v })); }} />
          </label></Card>
        );
      })}
    </div>
  );
}

/** For browsers without `field-sizing: content`. */
export function fit(el: HTMLTextAreaElement) {
  if (CSS.supports("field-sizing", "content")) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}
export const grow = (e: React.FormEvent<HTMLTextAreaElement>) => fit(e.currentTarget);
