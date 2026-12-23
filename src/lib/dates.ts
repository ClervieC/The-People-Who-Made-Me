export type Lang = "en" | "fr";
const locale = (l: Lang) => (l === "fr" ? "fr-FR" : "en-GB");

export const formatDay = (d: Date | string, timeZone: string, lang: Lang = "en") =>
  new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-US", { dateStyle: "long", timeZone }).format(new Date(d)).replace(lang === "fr" ? /^1 / : /$^/, "1er ");

export const formatMoment = (d: Date | string, timeZone: string, lang: Lang = "en") =>
  new Intl.DateTimeFormat(locale(lang), { dateStyle: "long", timeStyle: "short", timeZone }).format(new Date(d)).replace(lang === "fr" ? /^1 / : /$^/, "1er ");

/** "2027-12-25T09:00" as read on a wall clock in `timeZone`. */
export function toLocalInput(d: Date | string, timeZone: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(d)).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function fromLocalInput(local: string, timeZone: string): Date {
  const asUtc = new Date(`${local}:00Z`).getTime();
  let guess = asUtc;
  // Two passes settle the offset, including across a daylight-saving change.
  for (let i = 0; i < 2; i++) guess = asUtc - (new Date(`${toLocalInput(new Date(guess), timeZone)}:00Z`).getTime() - guess);
  return new Date(guess);
}
