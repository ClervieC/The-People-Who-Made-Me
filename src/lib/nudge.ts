import { formatDay } from "./dates";

type Way = { language: "en" | "fr"; email: string | null; emailOpens: boolean; byMessage: boolean; sentAt: string; timezone: string; site: string };

/** How to get back in: with their email, or their link while the site doesn't know it (or their address) yet. */
export function wayIn({ language, email, emailOpens, byMessage, sentAt, timezone, site }: Way): string {
  const sent = formatDay(sentAt, timezone, language);
  if (language === "fr") return emailOpens && email
    ? `Pour l’ouvrir, va sur ${site} et entre ton adresse e-mail : ${email}`
    : `Ton lien personnel est ${byMessage ? `dans mon message du ${sent}` : `dans mon e-mail du ${sent} (regarde aussi dans tes spams)`}. Si tu ne le retrouves pas, dis-le-moi.`;
  return emailOpens && email
    ? `To open it, go to ${site} and enter your email address: ${email}`
    : `Your personal link is ${byMessage ? `in my message from ${sent}` : `in my email from ${sent} (check your spam folder too)`}. If you can’t find it, just tell me.`;
}

export type NudgeReason = "unopened" | "empty" | "unfinished";
type Input = Way & { firstName: string; reason: NudgeReason; lastDay: string; ownerName: string };

/** A text to send by hand. It carries no personal link: a new one would switch off the one they already have. */
export function nudgeText({ firstName, reason, lastDay, ownerName, ...way }: Input): string {
  const until = formatDay(lastDay, way.timezone, way.language);
  if (way.language === "fr") {
    const body = {
      unopened: "J’ai préparé une page rien que pour toi dans le livre de mes 30 ans. Quelques mots et deux photos suffisent, et ça me ferait très plaisir.",
      empty: "Ta page dans le livre de mes 30 ans t’attend toujours ! Quelques mots et deux photos suffisent, et ça me ferait très plaisir.",
      unfinished: "Ta page dans le livre de mes 30 ans est commencée, il ne te reste plus qu’à la terminer. Quand tout est prêt, clique sur « J’ai fini ».",
    }[reason];
    return `Coucou ${firstName} ! ${body} Tu as jusqu’au ${until}.\n\n${wayIn(way)}\n\n${ownerName}`;
  }
  const body = {
    unopened: "I’ve made a page just for you in my 30th birthday book. A few words and two photographs are plenty, and they’d mean a lot to me.",
    empty: "Your page in my 30th birthday book is still waiting for you! A few words and two photographs are plenty, and they’d mean a lot to me.",
    unfinished: "You’ve started your page in my 30th birthday book, and it only needs finishing. When you’re happy with it, press “I’ve finished”.",
  }[reason];
  return `Hi ${firstName}! ${body} You have until ${until}.\n\n${wayIn(way)}\n\n${ownerName}`;
}
