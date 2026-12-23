"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { LanguageSwitch, suggestLanguage, useLanguage } from "@/components/language";
import { Notice, Polaroid, Postmark, Stamp } from "@/components/scrapbook";
import { api, explain } from "@/lib/client/api";
import { forgetPage, rememberPage } from "@/lib/client/device";
import { currentLink, rememberLink } from "@/lib/client/link";
import { ReturnForm } from "./return-form";
import { deriveLink } from "@/lib/crypto";
import { formatDay } from "@/lib/dates";

type Invitation = {
  firstName: string; emailHint: string | null; asksEmail: boolean; language: "en" | "fr"; started: boolean;
  ownerName: string; deadline: string; timezone: string; locked: boolean;
};

export function Welcome() {
  const { lang, L } = useLanguage();
  const router = useRouter();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [auth, setAuth] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const secret = location.hash.slice(1) || currentLink();
      if (!secret) return setMissing(true);
      try {
        const link = await deriveLink(secret).catch(() => null);
        if (!link) return setMissing(true);
        const found = await api<Invitation>("participant/lookup", "POST", { auth: link.auth });
        if (!live) return;
        rememberLink(secret);
        suggestLanguage(found.language);
        setAuth(link.auth);
        setInvitation(found);
      } catch (e) {
        if (live) setError(e);
      }
    })();
    return () => { live = false; };
  }, []);

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api("participant/session", "POST", { auth, email });
      const secret = currentLink();
      if (remember && secret) await rememberPage(email, secret);
      else await forgetPage(email);
      router.push("/contribute");
    } catch (err) {
      setFormError(err);
      setBusy(false);
    }
  }

  const lastDay = invitation && formatDay(new Date(new Date(invitation.deadline).getTime() - 1000), invitation.timezone, lang);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
      <header className="flex items-center justify-between pt-4">
        <Brand /><LanguageSwitch />
      </header>
      <main className="mt-6 sm:mt-10">
        {missing || error ? (
          <div className="sheet mx-auto max-w-xl p-6 sm:p-10">
            <h1 className="text-4xl">{L("We need your personal link", "Il nous faut ton lien personnel")}</h1>
            <div className="mt-5"><Notice tone="error">{missing
              ? L("Open the link in your invitation. If you copied it, make sure you copied all of it.", "Ouvre le lien de ton invitation. Si tu l’as copié, vérifie qu’il est complet.")
              : explain(error, L)}</Notice></div>
            <div className="mt-8 border-t border-sky pt-6"><ReturnForm /></div>
          </div>
        ) : !invitation ? (
          <div className="sheet mx-auto min-h-96 max-w-3xl p-10" role="status">{L("Opening your invitation…", "Ouverture de ton invitation…")}</div>
        ) : (
          <div className="sheet settle relative">
            <div className="airmail h-3" aria-hidden="true" />
            <div className="grid gap-10 p-6 sm:p-12 md:grid-cols-[1.35fr_1fr]">
              <div>
                <p className="hand">{L(`Dear ${invitation.firstName},`, `À toi, ${invitation.firstName},`)}</p>
                <h1 className="mt-2 text-[clamp(2.4rem,6vw,3.5rem)]">{invitation.started
                  ? L("Welcome back", "Te revoilà !")
                  : L("Some memories deserve to be kept forever.", "Certains souvenirs méritent d’être gardés pour toujours.")}</h1>
                {invitation.started ? (
                  <p className="mt-6">{invitation.locked
                    ? L("The deadline has passed, so your pages are safely sealed. You can still read them.", "La date limite est passée : tes pages sont bien scellées. Tu peux encore les relire.")
                    : L("Everything you saved is still here. Pick up where you left off, or change whatever you like.", "Tout ce que tu as enregistré est encore là. Reprends où tu en étais, ou modifie ce que tu veux.")}</p>
                ) : (
                  <div className="mt-6 space-y-4">
                    <p>{L("For my 30th birthday, I’m putting together a special book filled with stories, memories, photographs and little messages from the people who have been part of my life.", "Pour mes 30 ans, je prépare un livre rempli d’histoires, de souvenirs, de photos et de petits messages des personnes qui ont fait partie de ma vie.")}</p>
                    <p>{L("I’d love for you to be part of it.", "J’aimerais beaucoup que tu en fasses partie.")}</p>
                    <p>{L("There are no right or wrong answers. Write as much or as little as you like, be funny, nostalgic, sentimental or completely random. The most important thing is that it comes from you.", "Il n’y a pas de bonne ou de mauvaise réponse. Écris autant ou aussi peu que tu veux, avec humour, nostalgie, tendresse ou n’importe comment. L’important, c’est que ça vienne de toi.")}</p>
                    <p>{L("Thank you for being part of my story.", "Merci de faire partie de mon histoire.")}</p>
                    <p className="hand">{invitation.ownerName}</p>
                  </div>
                )}
              </div>
              <div className="space-y-6 border-sky md:border-l md:pl-10">
                <div className="flex items-start justify-between"><Postmark className="w-36" /><Stamp className="w-16" /></div>
                <form onSubmit={enter} className="space-y-3">
                  <label htmlFor="email" className="block font-medium">{invitation.asksEmail ? L("Your email address", "Ton adresse e-mail") : L("Confirm your email to open your page", "Confirme ton e-mail pour ouvrir ta page")}</label>
                  <p id="email-hint" className="text-[0.9375rem] text-slate">{invitation.asksEmail
                    ? L(`You’ll use it to come back to your page. ${invitation.ownerName} will see it too, to send you a reminder before the deadline.`, `Elle te servira à revenir sur ta page. ${invitation.ownerName} la verra aussi, pour t’envoyer un rappel avant la date limite.`)
                    : <>{L("The one that starts with", "Celui qui commence par")} {invitation.emailHint}</>}</p>
                  <input id="email" className="field" type="email" autoComplete="email" required value={email} aria-describedby="email-hint" onChange={(e) => setEmail(e.target.value)} />
                  <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]"><input type="checkbox" className="size-5 shrink-0 accent-raspberry" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{L("Next time, let me in with just my email on this device", "La prochaine fois, mon e-mail suffira sur cet appareil")}</label>
                  {formError ? <Notice tone="error">{explain(formError, L)}</Notice> : null}
                  <button className="btn btn-main w-full" disabled={busy}>{invitation.started ? L("Return to my page", "Revenir à ma page") : L("Start my page", "Commencer ma page")}</button>
                </form>
                <ul className="space-y-3 text-[0.9375rem]">
                  <li><strong>{L("French, English or both.", "Français, anglais ou les deux.")}</strong> {L("Write in whichever feels natural.", "Écris dans la langue qui te vient.")}</li>
                  <li><strong>{L(`Until ${lastDay}.`, `Jusqu’au ${lastDay}.`)}</strong> {L("Come back with this same link as often as you like, so keep it safe.", "Reviens avec ce même lien autant que tu veux : garde-le bien.")}</li>
                  <li><strong>{L("I can’t read it early.", "Je ne peux pas lire en avance.")}</strong> {L("Your words and photographs are locked on your device and stay sealed until the reveal.", "Tes mots et tes photos sont chiffrés sur ton appareil et restent scellés jusqu’à la découverte.")}</li>
                </ul>
              </div>
            </div>
          </div>
        )}
        {invitation && !invitation.started ? (
          <div className="mx-auto mt-14 flex max-w-lg justify-center gap-6" aria-hidden="true">
            <Polaroid scene="train" caption={L("where to next?", "on va où ?")} className="w-1/2 -rotate-3" />
            <Polaroid scene="table" caption={L("thirty already", "déjà trente")} className="w-1/2 rotate-2" />
          </div>
        ) : null}
      </main>
    </div>
  );
}
