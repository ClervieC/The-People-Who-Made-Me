/** The colours people can pick for their envelope: body, then flap. */
export const ENVELOPES = [
  { key: "sky", en: "Sky blue", fr: "Bleu ciel", body: "#B3DCF5", flap: "#8FCDEE" },
  { key: "pink", en: "Pink", fr: "Rose", body: "#FFD3E2", flap: "#F9B9D0" },
  { key: "sun", en: "Yellow", fr: "Jaune", body: "#FFE59A", flap: "#FFCF4A" },
  { key: "mint", en: "Mint", fr: "Menthe", body: "#BFE8D4", flap: "#97D6B8" },
  { key: "lilac", en: "Lilac", fr: "Lilas", body: "#DCCFF5", flap: "#C3B0EC" },
  { key: "coral", en: "Coral", fr: "Corail", body: "#FFB9A3", flap: "#F9977A" },
  { key: "raspberry", en: "Raspberry", fr: "Framboise", body: "#D94C85", flap: "#C22468" },
  { key: "navy", en: "Midnight blue", fr: "Bleu nuit", body: "#3D4F78", flap: "#22304D" },
] as const;

/** `colour` is what the person picked; without one, `tone` keeps the wall varied. */
export function Envelope({ open = false, colour, tone = 0, className = "" }: { open?: boolean; colour?: string; tone?: number; className?: string }) {
  const { key, body, flap } = ENVELOPES.find((e) => e.key === colour) ?? ENVELOPES[tone % 3];
  const [wax, ink] = key === "raspberry" ? ["#FFCF4A", "#22304D"] : ["#C22468", "#fff"];
  return (
    <svg viewBox="0 0 300 260" aria-hidden="true" className={`block w-full drop-shadow-md ${open ? "envelope-open" : ""} ${className}`}>
      <path d="M10 90h280v160H10z" fill={flap} />
      <path className="flap" d="M10 90L150 186 290 90z" fill={flap} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <g className="letter"><rect x="34" y="98" width="232" height="140" rx="6" fill="#fff" stroke="#B3DCF5" /><path d="M58 128h150M58 148h184M58 168h120" stroke="#B3DCF5" strokeWidth="4" strokeLinecap="round" /></g>
      <path d="M10 90L124 163 10 250zM290 90L176 163 290 250z" fill={body} /><path d="M10 250L128 160q22-15 44 0L290 250z" fill={body} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <path className="flap-front" d="M10 90L150 186 290 90z" fill={flap} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <g className="seal"><circle cx="150" cy="172" r="25" fill={wax} /><text x="150" y="181" textAnchor="middle" fontSize="25" fontWeight="600" fontFamily="var(--font-fredoka)" fill={ink}>30</text></g>
    </svg>
  );
}
