import { formatDay } from "./dates";

export type NudgeReason = "unopened" | "empty" | "unfinished";
type Input = { firstName: string; language: "en" | "fr"; reason: NudgeReason; byMessage: boolean; sentAt: string; lastDay: string; timezone: string; ownerName: string };

/** A text to send by hand. It carries no link: a new one would switch off the link they already have. */
export function nudgeText({ firstName, language, reason, byMessage, sentAt, lastDay, timezone, ownerName }: Input): string {
  const sent = formatDay(sentAt, timezone, language), until = formatDay(lastDay, timezone, language);
  if (language === "fr") {
    const where = byMessage ? `dans mon message du ${sent}` : `dans mon e-mail du ${sent} (regarde aussi dans tes spams)`;
    const body = {
      unopened: `J’ai préparé une page rien que pour toi dans le livre de mes 30 ans. Ton lien personnel est ${where}. Quelques lignes ou une photo suffisent, et ça me ferait très plaisir.`,
      empty: `Ta page dans le livre de mes 30 ans t’attend toujours ! Quelques lignes ou une photo suffisent, et ça me ferait très plaisir. Ton lien personnel est ${where}.`,
      unfinished: `Ta page dans le livre de mes 30 ans est commencée, il ne te reste plus qu’à la terminer. Quand tout est prêt, clique sur « J’ai fini ». Ton lien personnel est ${where}.`,
    }[reason];
    return `Coucou ${firstName} ! ${body}\n\nTu as jusqu’au ${until}. Si tu ne retrouves pas le lien, dis-le-moi.\n\n${ownerName}`;
  }
  const where = byMessage ? `in my message from ${sent}` : `in my email from ${sent} (check your spam folder too)`;
  const body = {
    unopened: `I’ve made a page just for you in my 30th birthday book. Your personal link is ${where}. A few lines or one photograph are plenty, and they’d mean a lot to me.`,
    empty: `Your page in my 30th birthday book is still waiting for you! A few lines or one photograph are plenty, and they’d mean a lot to me. Your personal link is ${where}.`,
    unfinished: `You’ve started your page in my 30th birthday book, and it only needs finishing. When you’re happy with it, press “I’ve finished”. Your personal link is ${where}.`,
  }[reason];
  return `Hi ${firstName}! ${body}\n\nYou have until ${until}. If you can’t find the link, just tell me.\n\n${ownerName}`;
}
