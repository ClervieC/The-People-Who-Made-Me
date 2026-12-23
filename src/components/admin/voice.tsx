"use client";
import { useEffect, useState } from "react";
import { type Memory, loadVoice } from "@/lib/client/useMemories";

export function VoicePlayer({ m }: { m: Memory }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true, made = "";
    loadVoice(m).then((blob) => {
      if (!live || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    }).catch((e) => { console.error(e); if (live) setFailed(true); });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [m]);
  if (!m.voice_id) return null;
  return (
    <section className="mt-8 border-t border-sky pt-7">
      <h3 className="font-display text-3xl font-semibold">Voice message</h3>
      {failed ? <p className="mt-3 text-raspberry">This voice message couldn’t be opened. Reload the page to try again.</p>
        : url ? <audio controls src={url} className="mt-4 w-full" aria-label={`Voice message from ${m.name}`} /> : <p className="mt-3">Rewinding the tape…</p>}
    </section>
  );
}
