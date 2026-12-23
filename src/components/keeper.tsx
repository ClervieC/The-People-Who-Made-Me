"use client";
import { useEffect, useState } from "react";
import { LanguageSwitch, useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, api, messageOf } from "@/lib/client/api";
import { ctx, deriveLink, generateVaultKeys, keysMatch, newLinkSecret, toB64, unseal, wrapContentKey } from "@/lib/crypto";
import { formatMoment, fromLocalInput, toLocalInput } from "@/lib/dates";

type RecoveryFile = { type: "the-people-who-made-me/recovery"; publicKey: string; privateKey: string; createdAt: string };
type Setup = { ownerName: string; revealAt: string; deadline: string; timezone: string; replacing: boolean };
type Session = { ownerName: string; timezone: string; revealAt: string; deadline: string; revealPassed: boolean; unlockAt: string; released: boolean };
type Person = { id: string; first_name: string; last_name: string; email: string; sealed_key: string };

export function Keeper() {
  const { L } = useLanguage();
  const [token, setToken] = useState<string | null>(null);
  const [self, setSelf] = useState(false);
  useEffect(() => { queueMicrotask(() => { setToken(location.hash.slice(1)); setSelf(location.search === "?me"); }); }, []);
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 sm:px-8">
      <header className="flex items-center justify-between py-4"><span className="whitespace-nowrap font-serif text-[1.05rem] font-semibold sm:text-xl">The People Who Made Me</span><LanguageSwitch /></header>
      <main className="sheet p-6 sm:p-12">
        <p className="hand">{L("Where the secret is kept", "Là où le secret est gardé")}</p>
        {token === null ? null : token ? <SetupVault token={token} self={self} /> : <UseVault />}
      </main>
    </div>
  );
}

/** `self`: the owner is making the vault without a separate keeper. */
function SetupVault({ token, self }: { token: string; self: boolean }) {
  const { lang, L } = useLanguage();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [keys, setKeys] = useState<RecoveryFile | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api<Setup>("keeper/setup", "POST", { token }).then(setSetup, (e) => setError(messageOf(e))); }, [token]);

  async function makeFile() {
    const file: RecoveryFile = keys ?? { type: "the-people-who-made-me/recovery", ...(await generateVaultKeys()), createdAt: new Date().toISOString() };
    setKeys(file);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
    a.download = "memory-book-recovery-file.json";
    a.click();
  }

  async function lock() {
    if (!keys || !setup) return;
    setBusy(true);
    setError("");
    try {
      const { lockUntilRound, roundFor, selfTest } = await import("@/lib/timelock");
      await selfTest();
      const round = roundFor(new Date(setup.revealAt));
      const lockedKey = await lockUntilRound(keys.privateKey, round);
      await api("keeper/setup", "POST", { token, vault: { publicKey: keys.publicKey, lockedKey, round, unlockAt: setup.revealAt } });
      setDone(true);
    } catch (e) {
      if (!(e instanceof ApiFailure)) console.error(e);
      setError(e instanceof ApiFailure ? e.message : L("The time-lock network couldn’t be reached. Please try again in a moment.", "Le réseau de verrouillage est injoignable. Réessaie dans un instant."));
    } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="space-y-4"><h1 className="mt-2 text-5xl">{L("The vault is locked.", "Le coffre est verrouillé.")}</h1>
        <p>{L(`Thank you. It will open by itself on ${formatMoment(setup!.revealAt, setup!.timezone, lang)}.`, `Merci. Il s’ouvrira tout seul le ${formatMoment(setup!.revealAt, setup!.timezone, lang)}.`)}</p>
        <p><strong>{L("Keep the recovery file somewhere safe, with a second copy.", "Garde le fichier de secours en lieu sûr, avec une deuxième copie.")}</strong> {self ? L("It can open everything early, so put it out of reach and forget about it.", "Il permet de tout ouvrir en avance : range-le hors de portée et oublie-le.") : L(`Please never give it to ${setup!.ownerName} before the reveal.`, `Ne le donne jamais à ${setup!.ownerName} avant la découverte.`)}</p>
        <p>{L("You’ll only need it if someone loses their link, if the date must come forward, or if the automatic opening fails. In that case, come back to this address and open the file.", "Tu n’en auras besoin que si quelqu’un perd son lien, si la date doit être avancée ou si l’ouverture automatique échoue. Dans ce cas, reviens à cette adresse et ouvre le fichier.")}</p>
        {self ? <a className="btn btn-main" href="/admin">{L("Back to my guests", "Retour à mes invités")}</a> : null}</div>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="mt-2 text-5xl">{L("Create the vault", "Créer le coffre")}</h1>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {setup ? (
        <>
          {self ? <p>{L(`The vault keeps every contribution sealed until ${formatMoment(setup.revealAt, setup.timezone, lang)}, then opens by itself. That date can be moved later at any time; bringing it forward needs the recovery file.`, `Le coffre garde toutes les contributions scellées jusqu’au ${formatMoment(setup.revealAt, setup.timezone, lang)}, puis s’ouvre tout seul. Tu pourras toujours repousser cette date ; pour l’avancer, il faudra le fichier de secours.`)}</p> : <>
          <p>{L(`${setup.ownerName} is making a birthday book from messages that must stay secret until ${formatMoment(setup.revealAt, setup.timezone, lang)}. You’ve been trusted to create the key that keeps them sealed.`, `${setup.ownerName} prépare un livre d’anniversaire avec des messages qui doivent rester secrets jusqu’au ${formatMoment(setup.revealAt, setup.timezone, lang)}. C’est à toi que revient la clé qui les garde scellés.`)}</p>
          <p>{L(`This takes two minutes. Please do it on your own device, without ${setup.ownerName} watching.`, `Cela prend deux minutes. Fais-le sur ton propre appareil, loin du regard de ${setup.ownerName}.`)}</p>
          </>}
          {setup.replacing ? <Notice>{L("A vault already exists. Continuing replaces it, and the old recovery file will stop working.", "Un coffre existe déjà. Continuer le remplace, et l’ancien fichier de secours ne fonctionnera plus.")}</Notice> : null}
          <section><h2 className="text-3xl">{L("1. Save the recovery file", "1. Enregistre le fichier de secours")}</h2>
            <p className="my-3">{L("It’s the only spare key. Without it, a lost link can’t be replaced.", "C’est le seul double de la clé. Sans lui, un lien perdu ne peut pas être remplacé.")}</p>
            <button className="btn btn-quiet" onClick={makeFile}>{L("Download the recovery file", "Télécharger le fichier de secours")}</button>
            {keys ? <label className="mt-4 flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-rust" checked={saved} onChange={(e) => setSaved(e.target.checked)} />{L("I’ve found the file and stored it safely", "J’ai retrouvé le fichier et je l’ai mis en lieu sûr")}</label> : null}
          </section>
          <section><h2 className="text-3xl">{L("2. Lock the vault", "2. Verrouille le coffre")}</h2>
            <button className="btn btn-main mt-3" disabled={!keys || !saved || busy} onClick={lock}>{busy ? L("Locking…", "Verrouillage…") : L("Lock until the reveal", "Verrouiller jusqu’à la découverte")}</button></section>
        </>
      ) : null}
    </div>
  );
}

function UseVault() {
  const { lang, L } = useLanguage();
  const [file, setFile] = useState<RecoveryFile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [newLink, setNewLink] = useState<{ person: Person; url: string } | null>(null);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "error"; text: string } | null>(null);

  async function run(work: () => Promise<string | void>) {
    setBusy(true);
    setMessage(null);
    try {
      const text = await work();
      if (text) setMessage({ tone: "good", text });
    } catch (e) {
      if (!(e instanceof ApiFailure)) console.error(e);
      setMessage({ tone: "error", text: messageOf(e) });
    } finally { setBusy(false); }
  }

  async function signIn(f: RecoveryFile) {
    const { sealed, ticket } = await api<{ sealed: string; ticket: string }>("keeper/challenge", "POST", {});
    const nonce = await unseal(f.privateKey, sealed, "keeper-login").catch(() => {
      throw new ApiFailure(403, "WRONG_KEY", L("This recovery file belongs to a different vault.", "Ce fichier correspond à un autre coffre."));
    });
    const s = await api<Session>("keeper/session", "POST", { nonce: toB64(nonce), ticket });
    setSession(s);
    setDate(toLocalInput(s.revealAt, s.timezone));
    setPeople((await api<{ people: Person[] }>("keeper/participants")).people);
  }

  const open = (chosen: File | undefined) => chosen && run(async () => {
    const f = await chosen.text().then((t) => JSON.parse(t) as RecoveryFile).catch(() => null);
    if (f?.type !== "the-people-who-made-me/recovery" || !(await keysMatch(f.publicKey, f.privateKey))) {
      throw new ApiFailure(400, "WRONG_KEY", L("This isn’t a recovery file.", "Ce n’est pas un fichier de secours."));
    }
    await signIn(f);
    setFile(f);
  });

  const reissue = (person: Person) => run(async () => {
    const contentKey = await unseal(file!.privateKey, person.sealed_key, ctx.contentKey(person.id));
    const secret = newLinkSecret();
    const { auth, wrapKey } = await deriveLink(secret);
    await api("keeper/reissue", "POST", { id: person.id, auth, wrapped: await wrapContentKey(wrapKey, contentKey, person.id) });
    setNewLink({ person, url: `${location.origin}/i#${secret}` });
  });

  const relock = () => run(async () => {
    const at = fromLocalInput(date, session!.timezone);
    const { lockUntilRound, roundFor } = await import("@/lib/timelock");
    const round = roundFor(at);
    await api("keeper/relock", "POST", { lockedKey: await lockUntilRound(file!.privateKey, round), round, unlockAt: at.toISOString() });
    setSession({ ...session!, revealAt: at.toISOString(), unlockAt: at.toISOString() });
    return L(`The vault now opens on ${formatMoment(at, session!.timezone, lang)}.`, `Le coffre s’ouvrira désormais le ${formatMoment(at, session!.timezone, lang)}.`);
  });

  const release = () => run(async () => {
    await api("keeper/release", "POST", { privateKey: file!.privateKey });
    setSession({ ...session!, released: true });
    return L("The vault is open.", "Le coffre est ouvert.");
  });

  return (
    <div className="space-y-8">
      <h1 className="mt-2 text-5xl">{L("The vault", "Le coffre")}</h1>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      {!session ? (
        <label className="block font-medium">{L("Open your recovery file", "Ouvre ton fichier de secours")}
          <input type="file" accept=".json,application/json" disabled={busy} className="field mt-3 font-normal" onChange={(e) => open(e.target.files?.[0])} /></label>
      ) : (
        <>
          <p>{session.released ? L("The vault has been opened.", "Le coffre a été ouvert.") : L(`The vault is set to open on ${formatMoment(session.revealAt, session.timezone, lang)}.`, `Le coffre s’ouvrira le ${formatMoment(session.revealAt, session.timezone, lang)}.`)}</p>
          {session.revealPassed && !session.released ? (
            <section><h2 className="text-3xl">{L("Open it by hand", "L’ouvrir à la main")}</h2><p className="my-3">{L("Only needed if the automatic opening failed.", "Seulement si l’ouverture automatique a échoué.")}</p>
              <button className="btn btn-main" disabled={busy} onClick={release}>{L("Open the vault now", "Ouvrir le coffre maintenant")}</button></section>
          ) : null}
          {!session.revealPassed ? (
            <>
              <section><h2 className="text-3xl">{L("Replace a lost link", "Remplacer un lien perdu")}</h2>
                <p className="my-3">{L(`Send the new link straight to that person, and don’t open it: it leads to their page. The old link stops working.`, `Envoie le nouveau lien directement à la personne, sans l’ouvrir : il mène à sa page. L’ancien lien ne fonctionnera plus.`)}</p>
                {newLink ? <div className="mb-4 border border-sand bg-white/60 p-4"><p className="font-medium">{L("New link for", "Nouveau lien pour")} {newLink.person.first_name} ({newLink.person.email})</p>
                  <input readOnly className="field mt-2" value={newLink.url} aria-label={L("New link", "Nouveau lien")} onFocus={(e) => e.target.select()} />
                  <button className="link min-h-11" onClick={() => navigator.clipboard.writeText(newLink.url)}>{L("Copy", "Copier")}</button></div> : null}
                {people.length ? <ul className="divide-y divide-sand border-y border-sand">{people.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="min-w-0 break-words">{p.first_name} {p.last_name}<br /><span className="text-[0.9375rem] text-umber">{p.email}</span></span>
                  <button className="link min-h-11" disabled={busy} onClick={() => reissue(p)}>{L("Create a new link", "Créer un nouveau lien")}</button></li>)}</ul> : <p className="text-umber">{L("Nobody has started writing yet.", "Personne n’a encore commencé à écrire.")}</p>}
              </section>
              <section><h2 className="text-3xl">{L("Change the reveal date", "Changer la date de découverte")}</h2>
                <label className="mt-3 block">{L("New date and time", "Nouvelle date et heure")} ({session.timezone})<input type="datetime-local" className="field mt-2" value={date} onChange={(e) => setDate(e.target.value)} /></label>
                <button className="btn btn-quiet mt-4" disabled={busy || !date} onClick={relock}>{L("Lock until this date", "Verrouiller jusqu’à cette date")}</button></section>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
