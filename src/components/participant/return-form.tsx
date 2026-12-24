"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { suggestLanguage, useLanguage } from "@/components/language";
import { Notice } from "@/components/scrapbook";
import { ApiFailure, api, explain } from "@/lib/client/api";
import { findPage, forgetPage } from "@/lib/client/device";
import { rememberLink } from "@/lib/client/link";
import { deriveLink, toB64 } from "@/lib/crypto";

/** The way in for everyone: an email address, on any device. */
export function ReturnForm() {
  const { L } = useLanguage();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function open(): Promise<string> {
    try {
      const { secret, language } = await api<{ secret: string; language: "en" | "fr" }>("participant/open", "POST", { email });
      suggestLanguage(language);
      return secret;
    } catch (e) {
      const raw = e instanceof ApiFailure && e.code === "NEED_LINK" ? await findPage(email) : null;
      if (!raw) throw e;
      const secret = toB64(raw);
      await api("participant/session", "POST", { auth: (await deriveLink(secret)).auth, email }).catch(() => { throw e; });
      return secret;
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      rememberLink(await open());
      await forgetPage(email);
      router.push("/contribute");
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-3">
      <label htmlFor="return-email" className="block font-medium">{L("Enter your email to open your page", "Entre ton e-mail pour ouvrir ta page")}</label>
      <div className="flex gap-2 max-sm:flex-col">
        <input id="return-email" className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-main shrink-0" disabled={busy}>{L("Open my page", "Ouvrir ma page")}</button>
      </div>
      {error ? <Notice tone="error">{explain(error, L)}</Notice> : null}
    </form>
  );
}
