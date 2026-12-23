"use client";
import { useState } from "react";
import { Notice } from "@/components/scrapbook";
import { api, messageOf } from "@/lib/client/api";

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      await api("admin/login", "POST", { email: form.get("email"), password: form.get("password") });
      location.assign("/admin");
    } catch (err) { setError(messageOf(err)); setBusy(false); }
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <div className="sheet p-7 sm:p-10">
        <h1 className="text-4xl">Your book</h1>
        <p className="mt-3">Sign in to see who’s taking part. What they write stays sealed.</p>
        <form method="post" onSubmit={submit} className="mt-7 space-y-5">
          <label className="block font-medium">Email<input name="email" type="email" required autoComplete="username" className="field mt-2 font-normal" /></label>
          <label className="block font-medium">Password<input name="password" type="password" required autoComplete="current-password" className="field mt-2 font-normal" /></label>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <button className="btn btn-main w-full" disabled={busy}>Sign in</button>
        </form>
      </div>
    </main>
  );
}
