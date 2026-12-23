"use client";
import { useEffect, useState } from "react";
import { Notice } from "@/components/scrapbook";
import { api, messageOf } from "@/lib/client/api";
import { formatDay, formatMoment, fromLocalInput, toLocalInput } from "@/lib/dates";

type Values = { owner_name: string; timezone: string; deadline_at: string; reveal_at: string; email_subject_en: string; email_body_en: string; email_subject_fr: string; email_body_fr: string };
type Vault = { unlockAt: string; createdAt: string; fingerprint: string; released: boolean } | null;

type Reminder = { day: string; audience: "everyone" | "unfinished" | "letters" | "summer"; sent: number };

export function SettingsForm() {
  const [v, setV] = useState<Values | null>(null);
  const [vault, setVault] = useState<Vault>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "error"; text: string } | null>(null);

  useEffect(() => {
    api<{ settings: Values; vault: Vault; reminders: Reminder[] }>("admin/settings").then(({ settings: s, vault, reminders }) => {
      setV({ ...s, deadline_at: toLocalInput(s.deadline_at, s.timezone), reveal_at: toLocalInput(s.reveal_at, s.timezone) });
      setVault(vault);
      setReminders(reminders);
    }, (e) => setMessage({ tone: "error", text: messageOf(e) }));
  }, []);

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setMessage(null);
    try { setMessage({ tone: "good", text: await work() }); } catch (e) { setMessage({ tone: "error", text: messageOf(e) }); }
    setBusy(false);
  }
  if (!v) return <div className="min-h-[60vh]">{message ? <Notice tone="error">{message.text}</Notice> : "Loading…"}</div>;
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  return (
    <div className="max-w-3xl space-y-12">
      <h1 className="text-5xl">Settings</h1>
      <section className="space-y-4">
        <h2 className="text-3xl">The vault</h2>
        {vault ? (
          <p>{vault.released ? "The vault has been opened." : <>Time-locked until <strong>{formatMoment(vault.unlockAt, v.timezone)}</strong>. Nobody can open it sooner, and you can move the reveal later below. To bring it forward or replace a lost link, open <a className="link" href="/keeper">the vault page</a> with the recovery file.</>} <span className="text-slate">Vault ID {vault.fingerprint}</span></p>
        ) : <p>The vault seals every contribution and opens by itself on your reveal date. Check that date below and save it first, then create the vault. You’ll download a recovery file to put away safely.</p>}
        {!vault ? <button className="btn btn-main" disabled={busy} onClick={() => run(async () => {
          const url = new URL((await api<{ url: string }>("admin/keeper-link", "POST", {})).url);
          location.assign(`/keeper?me${url.hash}`);
          return "Opening the vault…";
        })}>Create the vault</button> : null}
        {!vault?.released ? <p><button className="link min-h-11" disabled={busy} onClick={() => run(async () => { setLink((await api<{ url: string }>("admin/keeper-link", "POST", {})).url); return "This link works once. Send it to the person who will hold the recovery file for you."; })}>{vault ? "Replace the vault (only before anyone writes)" : "Or let someone else hold the recovery file"}</button></p> : null}
        {link ? <input readOnly className="field" aria-label="Vault link" value={link} onFocus={(e) => e.target.select()} /> : null}
      </section>
      <section className="space-y-4">
        <h2 className="text-3xl">Automatic reminders</h2>
        <ul className="divide-y divide-sky border-y border-sky">{reminders.map((r) => <li key={r.day} className="flex flex-wrap justify-between gap-x-6 py-3">
          <span><strong>{formatDay(`${r.day}T12:00:00Z`, "UTC")}</strong>, {r.audience === "everyone" ? "to everyone invited" : r.audience === "letters" ? "to those planning a letter they haven’t sent" : "to those who haven’t pressed “I’ve finished”"}</span>
          <span className="text-slate">{r.sent ? `Sent to ${r.sent}` : "Not sent yet"}</span></li>)}</ul>
      </section>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      <form className="space-y-10" onSubmit={(e) => { e.preventDefault(); void run(async () => {
        await api("admin/settings", "PUT", { ...v, deadline_at: fromLocalInput(v.deadline_at, v.timezone).toISOString(), reveal_at: fromLocalInput(v.reveal_at, v.timezone).toISOString() });
        return "Settings saved.";
      }); }}>
        <section className="space-y-4">
          <h2 className="text-3xl">Dates</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>Contributions lock at<input type="datetime-local" required className="field mt-1" value={v.deadline_at} onChange={set("deadline_at")} /></label>
            <label>Reveal at<input type="datetime-local" required className="field mt-1" value={v.reveal_at} onChange={set("reveal_at")} /></label>
            <label>Timezone<input className="field mt-1" required value={v.timezone} onChange={set("timezone")} /></label>
            <label>Your name, as signed<input className="field mt-1" required value={v.owner_name} onChange={set("owner_name")} /></label>
          </div>
          <p className="text-[0.9375rem] text-slate">Midnight on 1 December means people can write until the very end of 30 November.</p>
        </section>
        <section className="space-y-6">
          <div><h2 className="text-3xl">Invitation email</h2><p className="mt-2">These are filled in for each person: <code>{"{{first_name}} {{link}} {{deadline}} {{my_name}}"}</code></p></div>
          {(["en", "fr"] as const).map((l) => <fieldset key={l} className="space-y-3"><legend className="font-medium">{l === "en" ? "English" : "French"}</legend>
            <label className="block">Subject<input className="field mt-1" required value={v[`email_subject_${l}`]} onChange={set(`email_subject_${l}`)} /></label>
            <label className="block">Message<textarea className="field mt-1" rows={14} required value={v[`email_body_${l}`]} onChange={set(`email_body_${l}`)} /></label></fieldset>)}
        </section>
        <button className="btn btn-main" disabled={busy}>Save settings</button>
        {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      </form>
    </div>
  );
}
