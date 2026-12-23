"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, api, messageOf } from "@/lib/client/api";
import { readPeople } from "@/lib/csv";
import { formatDay, formatMoment } from "@/lib/dates";
import { forgetMemories } from "@/lib/client/useMemories";
import type { PersonInput } from "@/lib/person";

type Person = PersonInput & {
  id: string; reminded_at: string | null; sent_at: string | null; opened_at: string | null; invited: boolean;
  started: boolean; has_content: boolean; completed: boolean;
  letter_choice: string | null; letter_status: string | null; delivered_at: string | null;
};
type Overview = { people: Person[]; storage: { percent: number; limitGb: number } | null; deadline: string; revealAt: string; timezone: string; deadlinePassed: boolean; revealed: boolean; vaultReady: boolean; emailReady: boolean; addressReady: boolean };

const progressOf = (p: Person) => (p.completed ? "Completed" : p.started ? "Started" : "Not started");
const letterOf = (p: Person) => p.delivered_at ? "Delivered" : p.letter_status === "sent" ? "Sent"
  : p.letter_choice === "yes" ? (p.letter_status === "unsure" ? "Maybe" : "Planning to send") : p.letter_choice === "online" ? "Online only" : p.letter_choice === "undecided" ? "Undecided" : "–";

export function Dashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [message, setMessage] = useState<{ tone: "good" | "error" | "info"; text: string } | null>(null);
  const [editing, setEditing] = useState<Person | "new" | null>(null);
  const [deleting, setDeleting] = useState<Person | null>(null);
  const [sharing, setSharing] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  const load = useCallback(() => api<Overview>("admin/overview").then(setData, (e) => setMessage({ tone: "error", text: messageOf(e) })), []);
  useEffect(() => { void load(); }, [load]);

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setMessage(null);
    try { setMessage({ tone: "good", text: await work() }); } catch (e) { setMessage({ tone: "error", text: messageOf(e) }); }
    await load();
    setBusy(false);
  }

  if (!data) return <div className="min-h-[60vh]" role="status">{message ? <Notice tone="error">{message.text}</Notice> : "Loading…"}</div>;
  const day = (d: string) => formatDay(d, data.timezone);
  const count = (f: (p: Person) => boolean) => data.people.filter(f).length;
  const waiting = data.people.filter((p) => !p.invited && p.email);
  const canShare = data.vaultReady && !data.deadlinePassed;
  const canSend = canShare && data.emailReady;
  const open = (panel: { edit?: Person | "new"; share?: Person; remove?: Person }) => { setEditing(panel.edit ?? null); setSharing(panel.share ?? null); setDeleting(panel.remove ?? null); };

  const stats: [string, number][] = [
    ["Invited", count((p) => p.invited)], ["Started", count((p) => p.started)], ["Completed", count((p) => p.completed)],
    ["Pending", count((p) => p.invited && !p.completed)], ["Planning a letter", count((p) => p.letter_choice === "yes")],
    ["Letters sent", count((p) => p.letter_status === "sent")], ["Letters delivered", count((p) => !!p.delivered_at)],
  ];

  const invite = (p: Person) => run(async () => {
    const { result } = await api<{ result: string }>("admin/invite", "POST", { id: p.id });
    return result === "invited" ? `Invitation sent to ${p.first_name}.` : `${p.first_name} has already started, so a reminder was sent. It points back to the original link.`;
  });
  const inviteAll = () => run(async () => {
    setConfirmAll(false);
    const failed: string[] = [];
    for (const [i, p] of waiting.entries()) {
      setMessage({ tone: "info", text: `Sending ${i + 1} of ${waiting.length}…` });
      try { await api("admin/invite", "POST", { id: p.id }); } catch (e) { failed.push(`${p.first_name} (${messageOf(e)})`); }
      await new Promise((r) => setTimeout(r, 600)); // stays under the email service's rate limit
    }
    if (failed.length) throw new ApiFailure(0, "PARTIAL", `${waiting.length - failed.length} sent. Not sent: ${failed.join(", ")}`);
    return `${waiting.length} invitations sent.`;
  });
  const importCsv = (file: File | undefined) => file && run(async () => {
    const { people, problems } = readPeople(await file.text());
    if (!people.length) throw new ApiFailure(0, "CSV", problems.join(" ") || "This file has no participants.");
    const r = await api<{ added: number; skipped: number }>("admin/participants", "POST", { people });
    return `${r.added} added${r.skipped ? `, ${r.skipped} already in the book` : ""}.${problems.length ? ` Skipped: ${problems.join("; ")}.` : ""}`;
  });

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-5xl">{data.revealed ? "The book is open" : "The book is filling up"}</h1>
        <p className="mt-3 max-w-2xl">
          {data.revealed ? <>Everything is ready for you in <Link className="link" href="/admin/memories">The Memories</Link>.</>
            : <>Contributions close at the end of {day(new Date(new Date(data.deadline).getTime() - 1000).toISOString())}. The reveal is on {formatMoment(data.revealAt, data.timezone)}. Until then you’ll see who has taken part, never what they wrote.</>}
        </p>
        <dl className="mt-7 grid grid-cols-2 border-y border-azure/50 sm:grid-cols-4 lg:grid-cols-7">
          {stats.map(([label, n]) => <div key={label} className="flex flex-col-reverse justify-end py-4 pr-3"><dt className="text-[0.9375rem] text-slate">{label}</dt><dd className="font-display text-4xl font-semibold">{n}</dd></div>)}
        </dl>
        {data.storage ? <div className="mt-5 max-w-md">
          <label className="block text-[0.9375rem] text-slate" htmlFor="storage">Space for photographs and voice messages: {data.storage.percent}% of {data.storage.limitGb} GB used</label>
          <progress id="storage" className={`mt-1 h-2 w-full ${data.storage.percent >= 70 ? "text-raspberry" : "text-azure"}`} max={100} value={Math.min(data.storage.percent, 100)} />
          {data.storage.percent >= 70 ? <p className="mt-2 text-raspberry">Upgrade the Supabase plan before it’s full, or new photographs may be refused. Then set STORAGE_LIMIT_GB in Vercel and redeploy.</p> : null}
        </div> : null}
      </section>

      {!data.vaultReady || !data.emailReady || !data.addressReady ? (
        <Notice><strong>Before you invite anyone</strong>
          <ul className="mt-1 list-disc pl-5">
            {!data.vaultReady ? <li>Create the vault that seals everything. <Link className="link" href="/admin/settings">Open Settings</Link></li> : null}
            {!data.emailReady ? <li>Email isn’t set up. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel, then redeploy.</li> : null}
            {!data.addressReady ? <li>Your postal address is missing. Add POSTAL_ADDRESS on the server.</li> : null}
          </ul></Notice>
      ) : null}
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <section>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-3xl">People</h2>
          <button className="btn btn-quiet" onClick={() => open({ edit: "new" })}>Add someone</button>
          <label className="btn btn-quiet has-focus-visible:outline-3 has-focus-visible:outline-raspberry">Import CSV<input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={(e) => { void importCsv(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {waiting.length && canSend ? (confirmAll
            ? <span className="flex flex-wrap items-center gap-3">Email {waiting.length} {waiting.length === 1 ? "person" : "people"}? <button className="btn btn-main" disabled={busy} onClick={inviteAll}>Yes, send</button><button className="link min-h-11" onClick={() => setConfirmAll(false)}>Cancel</button></span>
            : <button className="btn btn-main" disabled={busy} onClick={() => setConfirmAll(true)}>Send {waiting.length} new {waiting.length === 1 ? "invitation" : "invitations"}</button>) : null}
        </div>
        {editing ? <PersonForm key={editing === "new" ? "new" : editing.id} person={editing === "new" ? null : editing} onClose={() => setEditing(null)} run={run} /> : null}

        {sharing ? <SharePerson key={sharing.id} person={sharing} onClose={() => setSharing(null)} onReady={load} /> : null}
        {deleting ? <DeletePerson key={deleting.id} person={deleting} revealed={data.revealed} onClose={() => setDeleting(null)} run={run} /> : null}

        {data.people.length ? (
          <table className="sheet mt-5 w-full text-left max-md:block">
            <thead className="border-b border-sky text-[0.9375rem] text-slate max-md:sr-only"><tr>{["Name", "Invitation", "Contribution", "Letter", "Actions"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-sky/70 max-md:block">
              {data.people.map((p) => (
                <tr key={p.id} className="align-top max-md:block max-md:p-4 md:[&>td]:px-4 md:[&>td]:py-3">
                  <td className="max-w-72 max-md:block"><span className="font-medium">{p.first_name} {p.last_name}</span><span className="block break-all text-[0.9375rem] text-slate">{p.email ?? "They’ll add their email"}</span></td>
                  <td className="max-md:block"><Mobile>Invitation: </Mobile>{!p.invited ? "Not sent" : p.opened_at ? "Opened" : "Sent"}{p.sent_at ? <span className="text-[0.9375rem] text-slate md:block"> {day(p.sent_at)}</span> : null}</td>
                  <td className="max-md:block"><Mobile>Contribution: </Mobile>{progressOf(p)}</td>
                  <td className="max-md:block"><Mobile>Letter: </Mobile>{letterOf(p)}</td>
                  <td className="max-md:block"><div className="flex flex-wrap gap-x-4 text-[0.9375rem]">
                    {canSend && p.email ? <button className="link min-h-11 md:min-h-0" disabled={busy} onClick={() => invite(p)}>{!p.invited ? "Invite" : p.has_content ? "Remind" : "Resend"}</button> : null}
                    {canShare && !p.has_content ? <button className="link min-h-11 md:min-h-0" disabled={busy} aria-label={`WhatsApp or SMS for ${p.first_name} ${p.last_name}`.trim()} onClick={() => open({ share: p })}>WhatsApp / SMS</button> : null}
                    <button className="link min-h-11 md:min-h-0" onClick={() => open({ edit: p })}>Edit</button>
                    {p.letter_choice === "yes" || p.delivered_at ? <button className="link min-h-11 md:min-h-0" disabled={busy} onClick={() => run(async () => { await api("admin/delivered", "POST", { id: p.id, delivered: !p.delivered_at }); return p.delivered_at ? "Marked as not delivered." : `${p.first_name}’s letter has arrived. No peeking!`; })}>{p.delivered_at ? "Undo delivered" : "Letter arrived"}</button> : null}
                    <button className="link min-h-11 md:min-h-0" disabled={busy} aria-label={`Delete ${p.first_name} ${p.last_name}`.trim()} onClick={() => open({ remove: p })}>Delete</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="sheet mt-5 p-8">Nobody here yet. Add people one by one, or import a CSV with the columns <code>first_name, last_name, email, language</code>. Leave the email empty for people you’ll invite by WhatsApp or SMS.</p>}
      </section>
    </div>
  );
}

const Mobile = ({ children }: { children: React.ReactNode }) => <span className="text-slate md:hidden">{children}</span>;

function PersonForm({ person, onClose, run }: { person: Person | null; onClose: () => void; run: (w: () => Promise<string>) => Promise<void> }) {
  const [v, setV] = useState<PersonInput>({ first_name: person?.first_name ?? "", last_name: person?.last_name ?? "", email: person?.email ?? "", language: person?.language ?? "en" });
  const [error, setError] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  const set = (k: keyof PersonInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const r = person ? await api<{ linkRevoked: boolean }>(`admin/participants/${person.id}`, "PATCH", v) : await api<{ added: number }>("admin/participants", "POST", { people: [v] });
      onClose();
      await run(async () => ("linkRevoked" in r && r.linkRevoked ? `Saved. The link sent to the old address no longer works, so send ${v.first_name} a new invitation.` : `${v.first_name} is saved.`));
    } catch (err) { setError(messageOf(err)); }
  }
  return (
    <form onSubmit={save} className="sheet mt-5 p-5 sm:p-7">
      <h3 className="text-2xl">{person ? `Edit ${person.first_name}` : "Add someone"}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label>First name<input ref={first} className="field mt-1" required maxLength={100} value={v.first_name} onChange={set("first_name")} /></label>
        <label>Last name<input className="field mt-1" maxLength={100} value={v.last_name} onChange={set("last_name")} /></label>
        <label>Email <span className="text-slate">(optional for WhatsApp or SMS)</span><input className="field mt-1" type="email" value={v.email ?? ""} onChange={set("email")} /></label>
        <label>Invitation language<select className="field mt-1" value={v.language} onChange={set("language")}><option value="en">English</option><option value="fr">French</option></select></label>
      </div>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      <div className="mt-5 flex flex-wrap items-center gap-3"><button className="btn btn-main">Save</button><button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button></div>
    </form>
  );
}

/** Two steps: phones only open another app from a direct tap, not after waiting for the server. */
function SharePerson({ person, onClose, onReady }: { person: Person; onClose: () => void; onReady: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [text]);
  const name = person.first_name;

  async function prepare() {
    setBusy(true);
    setError("");
    try {
      setText((await api<{ text: string }>("admin/invite", "POST", { id: person.id, byMessage: true })).text);
      await onReady();
    } catch (e) { setError(messageOf(e)); }
    setBusy(false);
  }
  const copy = () => navigator.clipboard.writeText(text).then(() => { setCopied(true); setError(""); }, () => setError("Your browser refused to copy. Try the WhatsApp or SMS button."));
  return (
    <section className="sheet mt-5 border-t-8 border-azure p-5 sm:p-7">
      <h3 ref={heading} tabIndex={-1} className="text-2xl outline-none">{text ? `${name}’s message is ready` : `Invite ${name} by WhatsApp or SMS`}</h3>
      {text ? <>
        <p className="mt-3 max-w-2xl">Choose where to send it, then pick {name} in your contacts. You can change the words before sending, but keep the link whole.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a className="btn btn-main" href={`whatsapp://send?text=${encodeURIComponent(text)}`}>Open WhatsApp</a>
          <a className="btn btn-quiet" href={`sms:?&body=${encodeURIComponent(text)}`}>Open SMS</a>
          <button className="btn btn-quiet" onClick={copy}>{copied ? "Copied" : "Copy the message"}</button>
        </div>
        <p className="mt-4 max-w-2xl text-[0.9375rem] text-slate">If WhatsApp doesn’t open, it isn’t installed on this device: copy the message instead. The link isn’t kept here, so send it before closing.</p>
      </> : <>
        <p className="mt-3 max-w-2xl">This writes a message in {person.language === "fr" ? "French" : "English"} with {name}’s personal link, ready to send from your phone. {person.invited ? <strong>The link they already have will stop working.</strong> : null}</p>
        <p className="mt-2 max-w-2xl">When {name} opens it, they’ll enter their email and it will be saved here{person.email ? <>, in place of <span className="break-all">{person.email}</span></> : null}.</p>
        <p className="mt-2 max-w-2xl text-[0.9375rem] text-slate">The link will stay in your conversation. Don’t open it, or you could see their page.</p>
      </>}
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      <div className="mt-5 flex flex-wrap gap-3">{text ? null : <button className="btn btn-main" disabled={busy} onClick={prepare}>Prepare the message</button>}<button className="btn btn-quiet" onClick={onClose}>{text ? "Done" : "Cancel"}</button></div>
    </section>
  );
}

function DeletePerson({ person, revealed, onClose, run }: { person: Person; revealed: boolean; onClose: () => void; run: (w: () => Promise<string>) => Promise<void> }) {
  const [typed, setTyped] = useState("");
  const box = useRef<HTMLHeadingElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  const name = person.first_name;
  const ready = !person.has_content || typed.trim().toLowerCase() === name.trim().toLowerCase();
  return (
    <form className="sheet mt-5 border-t-8 border-raspberry p-5 sm:p-7" onSubmit={(e) => {
      e.preventDefault();
      if (!ready) return;
      onClose();
      void run(async () => {
        await api(`admin/participants/${person.id}`, "DELETE", { withContent: person.has_content });
        forgetMemories();
        return `${name} and everything about them has been deleted.`;
      });
    }}>
      <h3 ref={box} tabIndex={-1} className="text-2xl outline-none">Delete {name} {person.last_name}?</h3>
      <p className="mt-3 max-w-2xl">{person.has_content
        ? <>This erases their name, email, link, and everything they added: words, photographs, voice message and letter details. {revealed ? "" : "You won’t have read any of it. "}<strong>It can’t be undone.</strong></>
        : <>This erases their name, email and invitation. Their link stops working. They haven’t written anything.</>}</p>
      <p className="mt-2 max-w-2xl text-[0.9375rem] text-slate">Emails already sent and backups already saved on your computer aren’t touched. They won’t be told.</p>
      {person.has_content ? <label className="mt-4 block max-w-sm">Type <strong>{name}</strong> to confirm<input className="field mt-1" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></label> : null}
      <div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-main" disabled={!ready}>Delete for good</button><button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button></div>
    </form>
  );
}
