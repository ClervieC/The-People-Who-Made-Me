import type { ReactNode } from "react";

/** Pink, blue, yellow: the garland's order. */
const EDGE = ["border-pink", "border-sky", "border-sun"], TINT = ["bg-[#ffe6ef]", "bg-[#e0f3fe]", "bg-[#fff3cc]"];

/** One thing to fill in or read. The tick shows it holds something. */
export function Card({ tone = 0, done = false, className = "", children }: { tone?: number; done?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`sheet relative border-t-8 p-5 sm:p-8 ${EDGE[tone % 3]} ${className}`}>
      {done ? <svg viewBox="0 0 32 32" className="pop absolute -top-5 right-5 size-9" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#1C6F96" stroke="#fff" strokeWidth="2" /><path d="M9.500 16.500l4.500 4.500 9-9.500" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
      {children}
    </div>
  );
}

/** The coloured top of each step, with its own drawing. */
export function Banner({ tone, art, children }: { tone: number; art: number; children: ReactNode }) {
  return (
    <header className={`relative flex items-center justify-between gap-3 rounded-[1.75rem] p-6 sm:p-9 ${TINT[tone % 3]}`}>
      <div className="min-w-0">{children}</div>
      <svg key={art} viewBox="0 0 120 120" className="settle w-24 shrink-0 sm:w-40" aria-hidden="true">{ART[art]}</svg>
    </header>
  );
}

const N = "#22304D";
const ART: Record<number, ReactNode> = {
  // You: a face in a party hat
  0: <><circle cx="60" cy="76" r="34" fill="#FFCF4A" /><path d="M36 50L64 6l22 48q-26-14-50-4z" fill="#F794B8" /><path d="M45 36l31-3M53 23l17-2" stroke="#fff" strokeWidth="5" /><circle cx="64" cy="8" r="7" fill="#C22468" /><circle cx="48" cy="72" r="4" fill={N} /><circle cx="73" cy="72" r="4" fill={N} /><path d="M46 86q14 13 28 0" fill="none" stroke={N} strokeWidth="4" strokeLinecap="round" /></>,
  // Memories: two instant photographs
  1: <><g transform="rotate(-10 45 60)"><rect x="12" y="24" width="60" height="70" rx="5" fill="#fff" stroke="#B3DCF5" strokeWidth="2" /><rect x="18" y="30" width="48" height="46" fill="#8FCDEE" /><path d="M18 76V62l14-16 12 14 8-8 14 16v8z" fill="#5FB3DE" /></g><g transform="rotate(9 78 64)"><rect x="50" y="32" width="60" height="70" rx="5" fill="#fff" stroke="#F794B8" strokeWidth="2" /><rect x="56" y="38" width="48" height="46" fill="#FFD9E6" /><circle cx="80" cy="60" r="11" fill="#C22468" /><path d="M56 72h48v12H56z" fill="#FFCF4A" /></g></>,
  // Message: a speech bubble with a heart
  2: <><path d="M22 18h76q14 0 14 14v44q0 14-14 14H62l-24 20 2-20H22Q8 90 8 76V32q0-14 14-14z" fill="#F794B8" /><path d="M60 76S34 60 34 45q0-12 12-12 9 0 14 9 5-9 14-9 12 0 12 12 0 15-26 31z" fill="#fff" /></>,
  // Blank page: paper and pencil
  3: <><rect x="18" y="14" width="68" height="92" rx="8" fill="#fff" stroke="#8FCDEE" strokeWidth="3" /><path d="M30 36h44M30 52h44M30 68h26" stroke="#B3DCF5" strokeWidth="5" strokeLinecap="round" /><g transform="rotate(38 82 66)"><rect x="74" y="22" width="17" height="62" fill="#FFCF4A" /><path d="M74 22v-6q0-6 8.500-6t8.500 6v6z" fill="#F794B8" /><path d="M74 84h17l-8.500 19z" fill="#FFE9C9" /><path d="M79 95l3.500 8 3.500-8z" fill={N} /></g></>,
  // Photographs: a camera
  4: <><rect x="8" y="36" width="104" height="68" rx="14" fill="#5FB3DE" /><path d="M40 36l7-14h26l7 14z" fill="#3B8DC0" /><path d="M8 56h104v14H8z" fill="#8FCDEE" /><circle cx="60" cy="70" r="25" fill="#fff" /><circle cx="60" cy="70" r="17" fill={N} /><circle cx="54" cy="64" r="5" fill="#fff" /><circle cx="97" cy="47" r="5" fill="#FFCF4A" /></>,
  // Letter: an envelope
  5: <g transform="rotate(-6 60 62)"><rect x="8" y="30" width="104" height="70" rx="9" fill="#fff" stroke="#F794B8" strokeWidth="3" /><path d="M10 36l50 38 50-38" fill="none" stroke="#F794B8" strokeWidth="4" strokeLinejoin="round" /><path d="M60 90s-17-10-17-21q0-8 8-8 6 0 9 6 3-6 9-6 8 0 8 8 0 11-17 21z" fill="#C22468" /></g>,
  // A last look: a wrapped present
  6: <><rect x="16" y="50" width="88" height="58" rx="6" fill="#8FCDEE" /><rect x="10" y="36" width="100" height="22" rx="6" fill="#5FB3DE" /><rect x="51" y="36" width="18" height="72" fill="#F794B8" /><path d="M60 36Q32 36 32 21q0-11 12-9 12 3 16 24 4-21 16-24 12-2 12 9 0 15-28 15z" fill="none" stroke="#C22468" strokeWidth="6" strokeLinejoin="round" /></>,
};
