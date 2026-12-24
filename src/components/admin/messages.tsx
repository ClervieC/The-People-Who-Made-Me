"use client";
import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/scrapbook";
import { api, messageOf } from "@/lib/client/api";
import { formatDay } from "@/lib/dates";
import { type NudgeReason, nudgeText } from "@/lib/nudge";

export type Invitee = {
  id: string; first_name: string; last_name: string; email: string | null; language: "en" | "fr"; invited: boolean; by_message: boolean; email_opens: boolean;
  sent_at: string | null; opened_at: string | null; has_content: boolean; to_nudge: boolean;
};

export function SendButtons({ text, onUse }: { text: string; onUse?: () => void }) {
  const [copied, setCopied] = useState<"" | "yes" | "refused">("");
  const copy = () => navigator.clipboard.writeText(text).then(() => { setCopied("yes"); onUse?.(); }, () => setCopied("refused"));
  return <>
    <div className="mt-5 flex flex-wrap gap-3">
      <a className="btn btn-main" onClick={onUse} href={`whatsapp://send?text=${encodeURIComponent(text)}`}>Open WhatsApp</a>
      <a className="btn btn-quiet" onClick={onUse} href={`sms:?&body=${encodeURIComponent(text)}`}>Open SMS</a>
      <button className="btn btn-quiet" onClick={copy}>{copied === "yes" ? "Copied" : "Copy the message"}</button>
    </div>
    {copied === "refused" ? <div className="mt-4"><Notice tone="error">Your browser refused to copy. Try the WhatsApp or SMS button.</Notice></div> : null}
  </>;
}

const reasonOf = (p: Invitee): NudgeReason => (p.has_content ? "unfinished" : p.opened_at ? "empty" : "unopened");
const GROUPS: [NudgeReason, string][] = [["unopened", "Never opened their link"], ["empty", "Opened it, wrote nothing yet"], ["unfinished", "Started, not finished"]];

/** People who have gone quiet, each with a message ready to send by hand. */
export function ToNudge({ people, deadline, timezone, ownerName, onChange }: { people: Invitee[]; deadline: string; timezone: string; ownerName: string; onChange: () => Promise<void> }) {
  const [picked, setPicked] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const quiet = people.filter((p) => p.to_nudge && p.sent_at);
  if (!quiet.length) return null;
  const textFor = (p: Invitee) => nudgeText({
    firstName: p.first_name, language: p.language, reason: reasonOf(p), byMessage: p.by_message, email: p.email, emailOpens: p.email_opens, site: location.origin, sentAt: p.sent_at!, timezone, ownerName,
    lastDay: new Date(new Date(deadline).getTime() - 1000).toISOString(),
  });
  const pick = (id: string) => { setPicked(id); setSent(false); setError(""); };
  async function done(p: Invitee) {
    try { await api("admin/nudged", "POST", { id: p.id }); pick(""); await onChange(); } catch (e) { setError(messageOf(e)); }
  }
  return (
    <section className="sheet border-t-8 border-sun p-5 sm:p-7" aria-labelledby="nudge">
      <h2 id="nudge" className="text-3xl">Worth a nudge</h2>
      <p className="mt-2 max-w-2xl">Nothing new from them for at least three days. Once you’ve nudged someone, they leave this list for a week.</p>
      {GROUPS.map(([reason, title]) => {
        const group = quiet.filter((p) => reasonOf(p) === reason);
        return group.length ? <div key={reason} className="mt-6"><h3 className="text-xl">{title} ({group.length})</h3>
          <ul className="mt-2 divide-y divide-sky border-y border-sky">{group.map((p) => (
            <li key={p.id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <span><strong className="font-medium">{p.first_name} {p.last_name}</strong> <span className="text-[0.9375rem] text-slate">{p.by_message ? "message" : "email"} sent {formatDay(p.sent_at!, timezone)}</span></span>
                <button className="link min-h-11" aria-expanded={picked === p.id} aria-label={`Write to ${p.first_name} ${p.last_name}`.trim()} onClick={() => pick(picked === p.id ? "" : p.id)}>{picked === p.id ? "Close" : "Write to them"}</button>
              </div>
              {picked === p.id ? <div className="pb-4">
                <p className="mt-2 max-w-2xl whitespace-pre-wrap rounded-xl bg-mist p-4">{textFor(p)}</p>
                <SendButtons text={textFor(p)} onUse={() => setSent(true)} />
                {sent ? <div className="mt-4 flex flex-wrap items-center gap-3"><span>Did you send it?</span><button className="btn btn-quiet" onClick={() => done(p)}>Yes, take {p.first_name} off the list</button></div> : null}
                {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
              </div> : null}
            </li>))}</ul></div> : null;
      })}
    </section>
  );
}

/** Two steps: phones only open another app from a direct tap, not after waiting for the server. */
export function SharePerson({ person, onClose, onReady }: { person: Invitee; onClose: () => void; onReady: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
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
  return (
    <section className="sheet mt-5 border-t-8 border-azure p-5 sm:p-7">
      <h3 ref={heading} tabIndex={-1} className="text-2xl outline-none">{text ? `${name}’s message is ready` : `Invite ${name} by WhatsApp or SMS`}</h3>
      {text ? <>
        <p className="mt-3 max-w-2xl">Choose where to send it, then pick {name} in your contacts. You can change the words before sending, but keep the link whole.</p>
        <SendButtons text={text} />
        <p className="mt-4 max-w-2xl text-[0.9375rem] text-slate">If WhatsApp doesn’t open, it isn’t installed on this device: copy the message instead. The message isn’t kept here, so send it before closing.</p>
      </> : <>
        <p className="mt-3 max-w-2xl">This writes a message in {person.language === "fr" ? "French" : "English"} with {name}’s personal link, ready to send from your phone. {person.invited ? <strong>The link they already have will stop working.</strong> : null}</p>
        <p className="mt-2 max-w-2xl">When {name} opens it, they’ll enter their email and it will be saved here{person.email ? <>, in place of <span className="break-all">{person.email}</span></> : null}.</p>
        <p className="mt-2 max-w-2xl text-[0.9375rem] text-slate">The link will stay in your conversation. Leave it alone, like their email address on the home page: both open their page.</p>
      </>}
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      <div className="mt-5 flex flex-wrap gap-3">{text ? null : <button className="btn btn-main" disabled={busy} onClick={prepare}>Prepare the message</button>}<button className="btn btn-quiet" onClick={onClose}>{text ? "Done" : "Cancel"}</button></div>
    </section>
  );
}
