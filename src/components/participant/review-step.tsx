"use client";
import { useState } from "react";
import { z } from "zod";
import { useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { explain } from "@/lib/client/api";
import type { Contribution } from "@/lib/client/useContribution";
import { FREE, MEMORIES, MESSAGE, answerText } from "@/lib/contribution";
import { Card } from "./parts";
import { Summary } from "./summary";

export function ReviewStep({ c, go, onDone }: { c: Contribution; go: (step: number) => void; onDone: () => void }) {
  const { L } = useLanguage();
  const a = c.answers!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const noName = !a.fullName.trim();
  const badEmail = !z.email().safeParse(a.email.trim()).success;
  const onePhoto = a.photos.length === 1;
  const written = [...MEMORIES, ...MESSAGE, ...FREE].some((q) => answerText(a, q.key)) || !!c.voice;

  async function finish() {
    setBusy(true);
    setError(null);
    try { await c.submit(); onDone(); } catch (e) { setError(e); } finally { setBusy(false); }
  }

  return (
    <>
      <Summary c={c} go={go} />
      <Card tone={0} className="mt-6 space-y-4 text-center">
        {noName || badEmail ? <Notice tone="error">{L("Please add your name and a valid email address in the first section.", "Ajoute ton nom et une adresse e-mail valide dans la première section.")}</Notice> : null}
        {onePhoto ? <Notice tone="error">{L("Please add at least one more photograph, or remove the one you added.", "Ajoute au moins une autre photo, ou retire celle que tu as ajoutée.")}</Notice> : null}
        {!a.photos.length ? <Notice>{L("There are no photographs yet. If you have two or more to share, they’d make the book.", "Il n’y a pas encore de photos. Si tu en as au moins deux à partager, elles feront le bonheur du livre.")}</Notice> : null}
        {!written && c.letter.choice !== "yes" ? <Notice>{L("You haven’t written anything yet. Even one line would mean a lot.", "Tu n’as encore rien écrit. Même une ligne compterait beaucoup.")}</Notice> : null}
        {error ? <Notice tone="error">{explain(error, L)}</Notice> : null}
        <button className="btn btn-main w-full px-12 text-xl sm:w-auto" disabled={busy || noName || badEmail || onePhoto} onClick={finish}>{L("I’ve finished", "J’ai fini")}</button>
        <p className="text-[0.9375rem] text-slate">{c.submittedAt ? L("You’ve already told me you’ve finished. Anything you change here is saved by itself.", "Tu m’as déjà dit que tu avais fini. Ce que tu modifies ici s’enregistre tout seul.") : L("Your pages join the book. You can still come back and change everything until the deadline.", "Tes pages rejoignent le livre. Tu pourras encore revenir et tout modifier jusqu’à la date limite.")}</p>
      </Card>
    </>
  );
}
