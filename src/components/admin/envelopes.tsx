"use client";
import { useEffect, useRef, useState } from "react";
import { Confetti, Notice, Polaroid } from "@/components/scrapbook";
import type { Memory } from "@/lib/client/useMemories";
import { ABOUT, FREE, MEMORIES, MESSAGE, answerText, relationshipLabel } from "@/lib/contribution";
import { type Shown, usePhotos } from "./photo";
import { VoicePlayer } from "./voice";

type Props = {
  people: Memory[];
  opened: Set<string>;
  onOpen: (m: Memory) => void;
  /** Made-up people: drawings stand in for photographs and voices. */
  sample?: boolean;
};

/** One envelope per person, opened one at a time. */
export function Envelopes({ people, opened, onOpen, sample = false }: Props) {
  const [current, setCurrent] = useState<Memory | null>(null);
  const sealed = people.filter((m) => !opened.has(m.id));
  const wall = useRef<HTMLHeadingElement>(null);
  const open = (m: Memory) => { setCurrent(m); onOpen(m); };
  const close = () => { setCurrent(null); setTimeout(() => wall.current?.focus()); };

  if (current) return <Opening key={current.id} m={current} sample={sample} tone={people.indexOf(current)} next={sealed.find((m) => m.id !== current.id)} onNext={open} onClose={close} left={sealed.length} />;
  return (
    <section>
      <h2 ref={wall} tabIndex={-1} className="text-4xl outline-none">{sealed.length
        ? sealed.length === people.length ? `${people.length} ${people.length === 1 ? "envelope is" : "envelopes are"} waiting for you` : `${sealed.length} ${sealed.length === 1 ? "envelope" : "envelopes"} still to open`
        : "You’ve opened them all"}</h2>
      <p className="mt-3 max-w-2xl">{sealed.length ? "Choose whoever you like. You can stop whenever you want: the ones you’ve opened are remembered." : "Open any of them again whenever you like."}</p>
      {sealed.length ? <button className="btn btn-main mt-6" onClick={() => open(sealed[0])}>{sealed.length === people.length ? "Open the first one" : "Open the next one"}</button> : null}
      <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
        {people.map((m, i) => (
          <li key={m.id}>
            <button className={`group block w-full transition-transform hover:-translate-y-1 ${["-rotate-2", "rotate-1", "rotate-2", "-rotate-1"][i % 4]}`} onClick={() => open(m)}>
              <Envelope open={opened.has(m.id)} tone={i} />
              <span className="hand mt-2 block break-words text-center text-navy">{m.name}</span>
              <span className="block text-center text-[0.9375rem] text-slate">{opened.has(m.id) ? "Opened" : "Sealed"}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Envelope({ open, tone = 0, className = "" }: { open: boolean; tone?: number; className?: string }) {
  const [body, flap] = [["#B3DCF5", "#8FCDEE"], ["#FFD3E2", "#F9B9D0"], ["#FFE59A", "#FFCF4A"]][tone % 3];
  return (
    <svg viewBox="0 0 300 260" aria-hidden="true" className={`block w-full drop-shadow-md ${open ? "envelope-open" : ""} ${className}`}>
      <path d="M10 90h280v160H10z" fill={flap} />
      <path className="flap" d="M10 90L150 186 290 90z" fill={flap} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <g className="letter"><rect x="34" y="98" width="232" height="140" rx="6" fill="#fff" stroke="#B3DCF5" /><path d="M58 128h150M58 148h184M58 168h120" stroke="#B3DCF5" strokeWidth="4" strokeLinecap="round" /></g>
      <path d="M10 90L120 172 10 250zM290 90L180 172 290 250z" fill={body} /><path d="M10 250L128 160q22-15 44 0L290 250z" fill={body} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <path className="flap-front" d="M10 90L150 186 290 90z" fill={flap} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <g className="seal"><circle cx="150" cy="172" r="25" fill="#C22468" /><text x="150" y="181" textAnchor="middle" fontSize="25" fontWeight="600" fontFamily="var(--font-fredoka)" fill="#fff">30</text></g>
    </svg>
  );
}

type Page = { key: string; body: React.ReactNode };

function Opening({ m, sample, tone, next, onNext, onClose, left }: { m: Memory; sample: boolean; tone: number; next?: Memory; onNext: (m: Memory) => void; onClose: () => void; left: number }) {
  const photos = usePhotos(m, "thumb");
  const [torn, setTorn] = useState(false);
  const [at, setAt] = useState(-1); // -1: still in the envelope
  const heading = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pages = pagesOf(m, photos, sample);
  const last = at === pages.length - 1;

  // Full screen, with nothing else around.
  useEffect(() => { const d = dialog.current; d?.showModal(); return () => d?.close(); }, []);
  // Long enough to see the flap lift and the letter come out.
  useEffect(() => {
    if (!torn) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setAt(0), calm ? 0 : 1300);
    return () => clearTimeout(t);
  }, [torn]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); heading.current?.parentElement?.scrollTo({ top: 0 }); }, [at]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("audio, input, textarea")) return;
      if (at < 0) return;
      if (e.key === "ArrowRight") setAt((n) => Math.min(n + 1, pages.length - 1));
      if (e.key === "ArrowLeft") setAt((n) => Math.max(n - 1, 0));
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [at, pages.length]);

  const page = pages[at];
  return (
    <dialog ref={dialog} aria-label={`From ${m.name}`} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-[linear-gradient(#E3F4FD,#FFF0F5)] text-navy">
      {!page ? (
        <div className="grid h-full place-content-center justify-items-center overflow-y-auto p-5 text-center">
          <button className="w-[min(78vw,26rem)] pt-10" disabled={torn} onClick={() => setTorn(true)} aria-label={`Open the envelope from ${m.name}`}><Envelope open={torn} tone={tone} /></button>
          <div ref={heading} tabIndex={-1} className="mt-6 outline-none"><p className="hand">From</p><h2 className="break-words text-5xl">{m.name}</h2></div>
          <p className="mt-4 text-slate" role="status">{torn ? "Opening…" : "Tap the envelope to open it"}</p>
          <button className={`link mt-4 min-h-11 ${torn ? "invisible" : ""}`} onClick={onClose}>Back to the envelopes</button>
        </div>
      ) : (
        <div className="mx-auto flex h-full max-w-4xl flex-col px-4 sm:px-8">
          <Confetti />
          <div className="flex items-center gap-4 py-3">
            <span className="max-w-[45%] truncate font-medium">{m.name}</span>
            <progress className="h-2 min-w-0 grow text-raspberry" max={pages.length} value={at + 1} aria-label={`Page ${at + 1} of ${pages.length}`} />
            <button className="link min-h-11 shrink-0" onClick={onClose}>Close</button>
          </div>
          <div className="min-h-0 grow overflow-y-auto p-1">
            <div key={page.key} ref={heading} tabIndex={-1} className="sheet settle grid min-h-full grid-cols-[minmax(0,1fr)] content-center px-5 py-8 outline-none sm:px-14">{page.body}</div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <button className="btn btn-quiet" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
            {!last ? <button className="btn btn-main" onClick={() => setAt(at + 1)}>Next</button>
              : next ? <button className="btn btn-main" onClick={() => onNext(next)}>Next envelope ({left} left)</button>
                : <button className="btn btn-main" onClick={onClose}>Back to the envelopes</button>}
          </div>
        </div>
      )}
    </dialog>
  );
}

function pagesOf(m: Memory, photos: Shown[] | null, sample: boolean): Page[] {
  const a = m.answers, fr = m.language === "fr";
  const pages: Page[] = [{ key: "hello", body: <div className="text-center">
    <p className="hand">A page from</p><h2 className="mt-2 break-words text-[clamp(2.75rem,9vw,5rem)] text-raspberry">{m.name}</h2>
    {a ? <p className="mt-4 text-lg text-slate">{[relationshipLabel(a.relationship), a.relationshipNote].filter(Boolean).join(" · ")}</p> : null}
  </div> }];
  if (m.damaged) pages.push({ key: "damaged", body: <Notice tone="error">This contribution couldn’t be opened. The other ones aren’t affected.</Notice> });
  if (a) for (const q of [...ABOUT, ...MEMORIES, ...MESSAGE, ...FREE]) {
    const text = answerText(a, q.key);
    if (!text) continue;
    const big = q.key === "threeWords" || q.key === "oneThing" || text.length < 90;
    pages.push({ key: q.key, body: <><h3 className="font-sans text-base font-normal leading-snug text-slate">{fr ? q.fr : q.en}</h3>
      <p className={`mt-5 whitespace-pre-wrap break-words ${big ? "font-display text-3xl leading-snug sm:text-4xl" : "text-xl leading-relaxed"}`}>{text}</p></> });
  }
  a?.photos.forEach((p, i) => {
    const shown = photos?.find((x) => x.id === p.id);
    pages.push({ key: `photo-${p.id}`, body: sample ? <Polaroid scene={i % 2 ? "hills" : "sea"} caption={p.caption} className="mx-auto w-full max-w-sm -rotate-1" />
      : !photos ? <p className="text-center" role="status">Developing the photographs…</p>
        : <figure className="mx-auto w-fit -rotate-1 border border-sky/60 bg-white p-3 shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element -- decrypted in the browser */}
          {shown?.url ? <img src={shown.url} alt={p.caption || `Photograph ${i + 1} from ${m.name}`} className="max-h-[52dvh] max-w-full object-contain" /> : <p className="p-6 text-raspberry">This photograph couldn’t be opened.</p>}
          {p.caption ? <figcaption className="hand mt-3 text-center">{p.caption}</figcaption> : null}</figure> });
  });
  if (m.voice_id) pages.push({ key: "voice", body: sample
    ? <><h3 className="text-3xl">Voice message</h3><p className="mt-4 text-lg">On the day, you’ll press play here and hear their voice.</p></> : <VoicePlayer m={m} /> });
  if (m.letter_choice === "yes" || m.delivered_at || m.transcript) pages.push({ key: "letter", body: m.transcript
    ? <><h3 className="text-3xl">Handwritten letter</h3><p className="mt-5 whitespace-pre-wrap break-words text-xl leading-relaxed">{m.transcript}</p></>
    : <div className="text-center"><p className="hand">One more thing</p><h3 className="mt-2 text-4xl">{m.delivered_at ? `Now open ${m.name}’s real letter` : "There may be a letter too"}</h3>
      <p className="mt-4 text-lg">{m.delivered_at ? "The paper one, waiting in your pile." : `${m.name} planned to send one by post. It isn’t marked as arrived.`}</p></div> });
  return pages;
}
