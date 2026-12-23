"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, api, explain } from "@/lib/client/api";
import { findPage, forgetPage } from "@/lib/client/device";
import { rememberLink } from "@/lib/client/link";
import { deriveLink } from "@/lib/crypto";

/** Back to a page already opened on this device, with only an email address. */
export function ReturnForm() {
  const { L } = useLanguage();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setUnknown(false);
    setError(null);
    try {
      const secret = await findPage(email);
      if (!secret) { setUnknown(true); setBusy(false); return; }
      await api("participant/session", "POST", { auth: (await deriveLink(secret)).auth, email });
      rememberLink(secret);
      router.push("/contribute");
    } catch (err) {
      if (err instanceof ApiFailure && (err.code === "UNKNOWN_LINK" || err.code === "WRONG_EMAIL")) { await forgetPage(email); setUnknown(true); }
      else setError(err);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-3">
      <label htmlFor="return-email" className="block font-medium">{L("Already started? Enter your email to continue", "Tu as déjà commencé ? Entre ton e-mail pour continuer")}</label>
      <div className="flex gap-2 max-sm:flex-col">
        <input id="return-email" className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-main shrink-0" disabled={busy}>{L("Continue my page", "Reprendre ma page")}</button>
      </div>
      {unknown ? <Notice tone="error">{L(
        "This device doesn’t have your page. Open the personal link in your invitation email. Nothing you saved is lost.",
        "Ta page n’est pas enregistrée sur cet appareil. Ouvre le lien personnel de ton e-mail d’invitation. Rien de ce que tu as enregistré n’est perdu.")}</Notice> : null}
      {error ? <Notice tone="error">{explain(error, L)}</Notice> : null}
    </form>
  );
}
