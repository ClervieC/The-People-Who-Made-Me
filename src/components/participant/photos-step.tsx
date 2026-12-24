"use client";
import { useRef, useState } from "react";
import { useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, explain } from "@/lib/client/api";
import type { Contribution } from "@/lib/client/useContribution";
import { fit, grow } from "./questions";

const MAX = 10;
const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif";
type Upload = { key: string; file: File; replaces?: string; progress: number; error?: unknown };

export function PhotosStep({ c }: { c: Contribution }) {
  const { L } = useLanguage();
  const photos = c.answers!.photos;
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [skipped, setSkipped] = useState(0);
  const [confirming, setConfirming] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());
  const room = MAX - photos.length - uploads.filter((u) => !u.replaces).length;

  const patch = (key: string, change: Partial<Upload>) => setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...change } : u)));

  function start(u: Upload) {
    patch(u.key, { error: undefined, progress: 0 });
    queue.current = queue.current.then(async () => {
      try {
        await c.uploadPhoto(u.file, (progress) => patch(u.key, { progress }), u.replaces);
        setUploads((list) => list.filter((x) => x.key !== u.key));
      } catch (e) {
        if (!(e instanceof ApiFailure)) console.error(e);
        patch(u.key, { error: e });
      }
    });
  }

  function add(files: FileList | null, replaces?: string) {
    const all = Array.from(files ?? []);
    const chosen = replaces ? all.slice(0, 1) : all.slice(0, room);
    setSkipped(replaces ? 0 : all.length - chosen.length);
    const fresh = chosen.map((file) => ({ key: crypto.randomUUID(), file, replaces, progress: 0 }));
    setUploads((list) => [...list, ...fresh]);
    fresh.forEach(start);
  }

  function move(index: number, by: -1 | 1) {
    c.update((a) => {
      const next = [...a.photos];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return { ...a, photos: next };
    });
  }

  async function remove(id: string) {
    setError(null);
    setConfirming(null);
    try { await c.removePhoto(id); } catch (e) { setError(e); }
  }

  return (
    <div className="space-y-8">
      {room > 0 ? (
        <label className="flex min-h-44 flex-col items-center justify-center rounded-[1.75rem] border-[3px] border-dashed border-azure bg-white p-6 text-center hover:bg-sky/20 has-focus-visible:outline-3 has-focus-visible:outline-raspberry">
          <input type="file" className="sr-only" accept={ACCEPT} multiple onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          <span className="btn btn-main pointer-events-none text-lg">{L("Choose photographs", "Choisir des photos")}</span>
          <span className="mt-3 text-slate">{photos.length === 0 ? L("JPG, PNG or HEIC, straight from your phone is fine", "JPG, PNG ou HEIC, directement depuis ton téléphone") : L(`Room for ${room} more`, `Encore ${room} possibles`)}</span>
        </label>
      ) : <Notice>{L("That’s all 10. Replace or remove one to change your selection.", "Tu as tes 10 photos. Remplace ou retire-en une pour changer ta sélection.")}</Notice>}
      {skipped > 0 ? <Notice tone="error">{L(`Only 10 photographs fit, so ${skipped} weren’t added.`, `Il n’y a de place que pour 10 photos : ${skipped} n’ont pas été ajoutées.`)}</Notice> : null}
      {photos.length === 1 && uploads.length === 0 ? <Notice>{L("Lovely. Add at least one more, please.", "Très beau. Ajoutes-en au moins une autre, s’il te plaît.")}</Notice> : null}
      {error ? <Notice tone="error">{explain(error, L)}</Notice> : null}

      {uploads.map((u) => (
        <div key={u.key} className="rounded-2xl border border-sky bg-white p-4">
          <p className="truncate font-medium">{u.file.name}</p>
          {u.error ? (
            <div className="mt-2 text-raspberry" role="alert">{explain(u.error, L)}
              <div className="mt-2 flex gap-5">
                <button className="link min-h-11" onClick={() => start(u)}>{L("Try again", "Réessayer")}</button>
                <button className="link min-h-11" onClick={() => setUploads((l) => l.filter((x) => x.key !== u.key))}>{L("Forget it", "Laisser tomber")}</button>
              </div>
            </div>
          ) : (
            <>
              <progress className="mt-2 h-2 w-full" max={1} value={u.progress} aria-label={u.file.name} />
              <p className="text-[0.9375rem] text-slate">{u.progress === 0 ? L("Preparing and locking…", "Préparation et chiffrement…") : `${Math.round(u.progress * 100)} %`}</p>
            </>
          )}
        </div>
      ))}

      <ol className="grid gap-8 sm:grid-cols-2">
        {photos.map((p, i) => (
          <li key={p.id} className={`sheet p-3 ${i % 2 ? "sm:rotate-1" : "sm:-rotate-1"}`} data-photo={p.id}>
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-mist">
              {/* eslint-disable-next-line @next/next/no-img-element -- decrypted in the browser */}
              {c.thumbs[p.id] ? <img src={c.thumbs[p.id]} alt={p.caption || L(`Photograph ${i + 1}`, `Photo ${i + 1}`)} className="h-full w-full object-contain" /> : <span className="text-slate">{L("Loading…", "Chargement…")}</span>}
            </div>
            <textarea className="ruled mt-3" placeholder={L("Where, when, who’s there? Tell the story, if you like.", "Où, quand, avec qui ? Raconte, si tu veux.")}
              aria-label={L(`Description of photograph ${i + 1}`, `Description de la photo ${i + 1}`)} value={p.caption} onInput={grow} ref={(el) => { if (el) fit(el); }}
              onChange={(e) => { const v = e.target.value; c.update((a) => ({ ...a, photos: a.photos.map((x) => (x.id === p.id ? { ...x, caption: v } : x)) })); }} />
            {confirming === p.id ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-4"><span>{L("Remove this photograph?", "Retirer cette photo ?")}</span>
                <button className="link min-h-11" onClick={() => remove(p.id)}>{L("Yes, remove", "Oui, retirer")}</button>
                <button className="link min-h-11" onClick={() => setConfirming(null)}>{L("Keep it", "La garder")}</button></div>
            ) : (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 text-[0.9375rem]">
                <button className="link min-h-11 min-w-6 disabled:opacity-40" disabled={i === 0} onClick={() => move(i, -1)} aria-label={L("Move earlier", "Déplacer avant")}>←</button>
                <button className="link min-h-11 min-w-6 disabled:opacity-40" disabled={i === photos.length - 1} onClick={() => move(i, 1)} aria-label={L("Move later", "Déplacer après")}>→</button>
                <label className="link inline-flex min-h-11 items-center has-focus-visible:outline-3 has-focus-visible:outline-raspberry">{L("Replace", "Remplacer")}
                  <input type="file" className="sr-only" accept={ACCEPT} onChange={(e) => { add(e.target.files, p.id); e.target.value = ""; }} /></label>
                <button className="link min-h-11" onClick={() => setConfirming(p.id)}>{L("Remove", "Retirer")}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
