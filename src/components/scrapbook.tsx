/** Small illustrated keepsakes, drawn in the book's palette. */
type Scene = "sea" | "hills" | "table" | "train";

const scenes: Record<Scene, React.ReactNode> = {
  sea: (
    <>
      <rect width="200" height="200" fill="#FFD9E6" /><circle cx="132" cy="84" r="25" fill="#F794B8" />
      <rect y="104" width="200" height="96" fill="#8FCDEE" />
      <path d="M0 122q25-8 50 0t50 0 50 0 50 0v78H0z" fill="#5FB3DE" /><path d="M0 158q40-14 90-4t110-2v48H0z" fill="#FFE59A" />
      <path d="M112 108h42M118 114h30M124 120h18" stroke="#FFD9E6" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M52 172v-34M36 142q16-18 32 0z" fill="#F794B8" stroke="#22304D" strokeWidth="2" /><path d="M60 171h22l5-9" fill="none" stroke="#22304D" strokeWidth="2" />
    </>
  ),
  hills: (
    <>
      <rect width="200" height="200" fill="#E3F4FD" /><path d="M0 112l46-50 36 36 40-54 78 76v80H0z" fill="#F9B9D0" />
      <path d="M122 44l18 17-12 5-10-6-9 5z" fill="#FFFFFF" /><path d="M0 134q60-30 110-6t90-10v82H0z" fill="#8FCDEE" />
      <path d="M0 166q70-28 200-6v40H0z" fill="#5FB3DE" /><path d="M92 200q30-22 8-40t18-30" fill="none" stroke="#F0F9FF" strokeWidth="7" />
      <path d="M34 160v-22M34 122l-11 26h22zM160 152v-18M160 118l-10 24h20z" fill="#1C6F96" stroke="#1C6F96" strokeWidth="2" />
    </>
  ),
  table: (
    <>
      <rect width="200" height="200" fill="#F794B8" /><rect y="132" width="200" height="68" fill="#F0F9FF" />
      <path d="M0 146h200M0 176h200M40 132v68M100 132v68M160 132v68" stroke="#F9B9D0" strokeWidth="5" opacity=".55" />
      <ellipse cx="100" cy="150" rx="58" ry="11" fill="#FFFFFF" /><path d="M58 104h84v42q-42 14-84 0z" fill="#5FB3DE" />
      <path d="M58 104q0-12 42-12t42 12v8q-7 12-14 0-7 12-14 0-7 12-14 0-7 12-14 0-7 12-14 0-7 12-14 0-4 6-8 0z" fill="#FFFFFF" />
      <path d="M80 95V72M100 92V68M120 95V72" stroke="#8FCDEE" strokeWidth="5" />
      <path d="M80 68q-5-6 0-13 5 7 0 13M100 64q-5-6 0-13 5 7 0 13M120 68q-5-6 0-13 5 7 0 13" fill="#F0F9FF" />
    </>
  ),
  train: (
    <>
      <rect width="200" height="200" fill="#5FB3DE" /><rect x="20" y="22" width="160" height="112" rx="12" fill="#E3F4FD" />
      <path d="M20 100q50-34 92-8t68-10v40q0 12-12 12H32q-12 0-12-12z" fill="#8FCDEE" /><circle cx="60" cy="58" r="13" fill="#F794B8" />
      <path d="M20 44h160" stroke="#3B8DC0" strokeWidth="4" /><rect y="150" width="200" height="50" fill="#3B8DC0" />
      <path d="M120 150v-22h28v22zM148 133q12 0 12 7t-12 7" fill="#FFFFFF" stroke="#22304D" strokeWidth="2" />
      <path d="M40 150l8-12h44l-4 12z" fill="#F9B9D0" stroke="#22304D" strokeWidth="2" />
    </>
  ),
};

export function Polaroid({ scene, caption, className = "" }: { scene: Scene; caption: string; className?: string }) {
  return (
    <figure className={`sheet rounded-lg p-3 pb-2 ${className}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true" className="block w-full rounded-sm">{scenes[scene]}</svg>
      <figcaption className="hand pt-2 text-center max-sm:text-lg max-sm:leading-tight">{caption}</figcaption>
    </figure>
  );
}

export function Stamp({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 84" className={className} aria-hidden="true">
      <rect x="2" y="2" width="66" height="80" fill="#FFFFFF" stroke="#F9B9D0" strokeWidth="4" strokeDasharray="0 7" strokeLinecap="round" />
      <rect x="9" y="9" width="52" height="66" fill="#C22468" />
      <text x="35" y="50" textAnchor="middle" fontFamily="inherit" fontSize="30" fill="#FFFFFF">30</text>
      <path d="M15 62h40" stroke="#FFFFFF" /><text x="35" y="71" textAnchor="middle" fontFamily="inherit" fontSize="6.5" fill="#FFFFFF" letterSpacing="1">SOUVENIR</text>
    </svg>
  );
}

export function Postmark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 70" className={className} aria-hidden="true" fill="none" stroke="#3B8DC0" strokeWidth="1.6">
      <circle cx="35" cy="35" r="30" /><circle cx="35" cy="35" r="20" /><path d="M17 35h36" />
      <path d="M68 18q10-6 20 0t20 0 20 0 20 0M68 30q10-6 20 0t20 0 20 0 20 0M68 42q10-6 20 0t20 0 20 0 20 0M68 54q10-6 20 0t20 0 20 0 20 0" />
    </svg>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "good"; children: React.ReactNode }) {
  const edge = { info: "border-sky", error: "border-raspberry", good: "border-ocean" }[tone];
  return <div role={tone === "error" ? "alert" : "status"} className={`border-l-4 ${edge} rounded-r-lg bg-mist px-4 py-3 ${tone === "error" ? "text-raspberry" : ""}`}>{children}</div>;
}

export function Balloons({ className = "" }: { className?: string }) {
  const balloon = (x: number, y: number, fill: string, delay: string) => (
    <g className="bob" style={{ animationDelay: delay, transformOrigin: `${x}px ${y + 120}px` }}>
      <path d={`M${x} ${y + 47}q-10 42 4 78t-6 72`} fill="none" stroke="#3B8DC0" strokeWidth="1.5" />
      <path d={`M${x - 6} ${y + 52}l6-9 6 9z`} fill={fill} /><ellipse cx={x} cy={y} rx="35" ry="44" fill={fill} />
      <path d={`M${x - 20} ${y - 12}q4-16 15-20`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".75" />
    </g>
  );
  return <svg viewBox="0 0 210 260" className={className} aria-hidden="true">{balloon(52, 74, "#7CC8F0", "0s")}{balloon(152, 84, "#FFCF4A", "-3s")}{balloon(102, 52, "#F794B8", "-1.5s")}</svg>;
}

/** One shower of confetti. Nothing moves for people who prefer less motion. */
export function Confetti() {
  const colours = ["#F794B8", "#7CC8F0", "#FFCF4A", "#C22468", "#3B8DC0"];
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden print:hidden" aria-hidden="true">
      {Array.from({ length: 70 }, (_, i) => (
        <span key={i} className="confetti absolute top-0 block" style={{
          left: `${(i * 37) % 100}%`, width: 7 + (i % 3) * 3, height: i % 4 ? 14 + (i % 5) * 2 : 10, borderRadius: i % 4 ? 2 : 99, background: colours[i % 5],
          animationDelay: `${((i * 53) % 90) / 100}s`, "--drift": `${((i * 29) % 120) - 60}px`, "--spin": `${360 + ((i * 97) % 540)}deg`,
        } as React.CSSProperties} />
      ))}
    </div>
  );
}
