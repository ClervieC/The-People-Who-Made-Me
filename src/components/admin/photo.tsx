"use client";
import { useEffect, useState } from "react";
import { type Memory, loadPhotos } from "@/lib/client/useMemories";

export type Shown = { id: string; caption: string; url: string | null };

/** Decrypted object URLs for one person's photographs; null url means it failed. */
export function usePhotos(m: Memory, size: "full" | "thumb") {
  const [photos, setPhotos] = useState<Shown[] | null>(null);
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    (async () => {
      const list = await loadPhotos(m, size);
      const shown: Shown[] = [];
      for (const p of list) {
        try {
          const url = URL.createObjectURL(await p.load());
          urls.push(url);
          shown.push({ id: p.id, caption: p.caption, url });
        } catch (e) { console.error(e); shown.push({ id: p.id, caption: p.caption, url: null }); }
        if (!live) { urls.forEach((u) => URL.revokeObjectURL(u)); return; }
      }
      setPhotos(shown);
    })().catch((e) => { console.error(e); if (live) setPhotos((m.answers?.photos ?? []).map((p) => ({ ...p, url: null }))); });
    return () => { live = false; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [m, size]);
  return photos;
}

export async function saveBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
