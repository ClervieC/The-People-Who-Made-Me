"use client";
import { useLanguage } from "@/components/language";
import type { Contribution } from "@/lib/client/useContribution";
import type { Question } from "@/lib/contribution";

export function QuestionList({ c, questions }: { c: Contribution; questions: Question[] }) {
  const { L } = useLanguage();
  const a = c.answers!;
  return (
    <div className="space-y-14">
      {questions.map((q) => {
        const label = <span className="block max-w-2xl font-display text-[1.65rem] font-semibold leading-tight">{L(q.en, q.fr)}</span>;
        const hint = q.hint ? <span className="hand mt-2 block">{L(...q.hint)}</span> : null;
        if (q.key === "threeWords") {
          return (
            <fieldset key={q.key}>
              <legend>{label}</legend>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {a.threeWords.map((word, i) => (
                  <input key={i} className="border-b-2 border-sky bg-transparent px-1 py-2 text-center font-display text-2xl focus:border-raspberry"
                    aria-label={L(`Word ${i + 1}`, `Mot ${i + 1}`)} placeholder={String(i + 1)} value={word}
                    onChange={(e) => { const v = e.target.value; c.update((s) => ({ ...s, threeWords: s.threeWords.map((w, j) => (j === i ? v : w)) as [string, string, string] })); }} />
                ))}
              </div>
            </fieldset>
          );
        }
        const key = q.key;
        return (
          <label key={key} className="block">
            {label}{hint}
            <textarea className={`ruled mt-4 ${key === "free" ? "ruled-page" : ""}`} value={a[key]} onInput={grow} ref={(el) => { if (el) fit(el); }}
              onChange={(e) => { const v = e.target.value; c.update((s) => ({ ...s, [key]: v })); }} />
          </label>
        );
      })}
    </div>
  );
}

/** For browsers without `field-sizing: content`. */
function fit(el: HTMLTextAreaElement) {
  if (CSS.supports("field-sizing", "content")) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}
const grow = (e: React.FormEvent<HTMLTextAreaElement>) => fit(e.currentTarget);
