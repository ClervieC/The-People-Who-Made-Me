"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, explain } from "@/lib/client/api";
import { MAX_SECONDS, canRecord, recordingType } from "@/lib/client/audio";
import type { Contribution } from "@/lib/client/useContribution";
import { Card } from "./parts";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const never = () => () => {};

export function VoiceMessage({ c }: { c: Contribution }) {
  const { L } = useLanguage();
  const [seconds, setSeconds] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState<Blob | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);
  const supported = useSyncExternalStore(never, canRecord, () => true);
  const recording = seconds !== null;

  // Moving to another step ends the recording and keeps it.
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; if (recorder.current?.state === "recording") recorder.current.stop(); };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const tick = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(Math.min(s, MAX_SECONDS));
      if (s >= MAX_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 250);
    return () => clearInterval(tick);
  }, [recording]);
  useEffect(() => {
    if (!recording && progress === null) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [recording, progress]);

  async function keep(audio: Blob) {
    setError(null);
    setFailed(null);
    setProgress(0);
    try { await c.uploadVoice(audio, setProgress); } catch (e) {
      if (!(e instanceof ApiFailure)) console.error(e);
      setError(e);
      if (!(e instanceof ApiFailure && ["UNREADABLE_AUDIO", "AUDIO_TOO_LONG", "DEADLINE_PASSED"].includes(e.code))) setFailed(audio);
    }
    setProgress(null);
  }

  async function record() {
    setError(null);
    setFailed(null);
    setAsking(true);
    let mic: MediaStream;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) {
      setError(new ApiFailure(0, (e as Error).name === "NotFoundError" ? "NO_MIC" : "MIC_BLOCKED", "No microphone"));
      setAsking(false);
      return;
    }
    setAsking(false);
    if (gone.current) { mic.getTracks().forEach((t) => t.stop()); return; }
    const parts: Blob[] = [];
    const r = new MediaRecorder(mic, { mimeType: recordingType(), audioBitsPerSecond: 96_000 });
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      mic.getTracks().forEach((t) => t.stop());
      setSeconds(null);
      void keep(new Blob(parts, { type: r.mimeType }));
    };
    recorder.current = r;
    r.start();
    setSeconds(0);
  }

  async function remove() {
    setConfirming(false);
    setError(null);
    try { await c.removeVoice(); } catch (e) { setError(e); }
  }

  const idle = !recording && progress === null;
  return (
    <Card tone={1} done={!!c.voice}><section>
      <h2 className="font-display text-[1.65rem] font-semibold leading-tight">{L("Or say it out loud", "Ou dis-le de vive voix")}</h2>
      <p className="mt-2 max-w-xl">{L("Up to three minutes, if you like. A story, a song, a hello. I’ll hear it on the day the book opens.", "Trois minutes au maximum, si tu en as envie. Une histoire, une chanson, un bonjour. Je l’écouterai le jour où le livre s’ouvrira.")}</p>

      <div className="mt-6 space-y-4">
        {recording ? (
          <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-sky bg-mist p-4">
            <span className="size-3 animate-pulse rounded-full bg-raspberry motion-reduce:animate-none" aria-hidden />
            <span className="font-display text-3xl font-semibold tabular-nums" role="timer">{clock(seconds)} <span className="font-sans text-base font-normal text-slate">/ {clock(MAX_SECONDS)}</span></span>
            <button className="btn btn-main ml-auto" onClick={() => recorder.current?.stop()}>{L("Stop", "Arrêter")}</button>
            <span className="sr-only" role="status">{L("Recording", "Enregistrement en cours")}</span>
          </div>
        ) : null}
        {progress !== null ? <div role="status"><progress className="h-2 w-full" max={1} value={progress} aria-label={L("Saving your message", "Enregistrement de ton message")} /><p className="text-[0.9375rem] text-slate">{L("Locking and saving your message…", "Chiffrement et enregistrement de ton message…")}</p></div> : null}
        {idle && c.voice ? (c.voice.url ? <audio controls preload="metadata" src={c.voice.url} className="w-full" aria-label={L("Your voice message", "Ton message vocal")} />
          : <p className="text-slate">{c.voice.failed ? L("Your message is saved, but it couldn’t be loaded. Reload the page to listen to it.", "Ton message est bien enregistré, mais impossible de le charger. Recharge la page pour l’écouter.") : L("Loading your message…", "Chargement de ton message…")}</p>) : null}
        {error ? <Notice tone="error">{explain(error, L)}{failed ? <div><button className="link min-h-11" onClick={() => keep(failed)}>{L("Try again with the same recording", "Réessayer avec le même enregistrement")}</button></div> : null}</Notice> : null}

        {idle ? (confirming ? (
          <div className="flex flex-wrap items-center gap-x-4"><span>{L("Remove this message?", "Retirer ce message ?")}</span>
            <button className="link min-h-11" onClick={remove}>{L("Yes, remove", "Oui, retirer")}</button>
            <button className="link min-h-11" onClick={() => setConfirming(false)}>{L("Keep it", "Le garder")}</button></div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {supported ? <button className="btn btn-quiet" disabled={asking} onClick={record}>{c.voice ? L("Record again", "Recommencer") : L("Record a message", "Enregistrer un message")}</button> : null}
            <label className="link inline-flex min-h-11 items-center has-focus-visible:outline-3 has-focus-visible:outline-raspberry">{L("Choose an audio file", "Choisir un fichier audio")}
              <input type="file" className="sr-only" accept="audio/*,.m4a,.mp3,.wav" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void keep(f); }} /></label>
            {c.voice ? <button className="link min-h-11" onClick={() => setConfirming(true)}>{L("Remove", "Retirer")}</button> : null}
          </div>
        )) : null}
        {idle && c.voice && !confirming ? <p className="text-[0.9375rem] text-slate">{L("Saved. A new recording takes its place.", "Enregistré. Un nouvel enregistrement le remplacera.")}</p> : null}
      </div>
    </section></Card>
  );
}
