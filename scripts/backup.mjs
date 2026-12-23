// Copies the database and the photographs to this computer. Contents stay encrypted.
//   npm run backup                 → ~/memory-book-backups
//   npm run backup -- /other/folder
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

process.umask(0o077);
const root = process.argv[2] ?? `${homedir()}/memory-book-backups`;
const TABLES = ["settings", "vault", "participants", "invitations", "contributions", "photos", "letters", "reminders", "reminder_deliveries", "recordings", "storage_alerts", "thanks_deliveries", "openings", "party_poll"];
const LATER = new Set(TABLES.slice(TABLES.indexOf("reminders"))); // added by later migrations
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
const files = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } }).storage.from("photographs");

try {
  await mkdir(`${root}/photos`, { recursive: true });
  // One snapshot, kept as Postgres wrote it so dates lose no precision.
  const parts = await sql.begin("isolation level repeatable read read only", async (tx) => {
    const out = [];
    for (const t of TABLES) {
      // Databases that haven't had every migration yet.
      if (LATER.has(t) && !(await tx`select to_regclass(${`public.${t}`}) as found`)[0].found) { console.log(`No ${t} table yet, skipped.`); continue; }
      out.push(`${JSON.stringify(t)}:${(await tx.unsafe(`select coalesce(json_agg(t), '[]')::text as rows from public.${t} t`))[0].rows}`);
    }
    return out;
  });
  const text = `{${parts.join(",\n")}}`;
  const data = JSON.parse(text);

  // Stored photographs never change, so each one is downloaded only once.
  let fresh = 0;
  const missing = [];
  for (const p of data.photos.filter((x) => x.uploaded_at)) {
    for (const size of ["full", "thumb"]) {
      const target = `${root}/photos/${p.participant_id}/${p.id}/${size}`;
      if (await stat(target).then((s) => s.size > 0, () => false)) continue;
      const { data: blob, error } = await files.download(`${p.participant_id}/${p.id}/${size}`);
      if (error) { missing.push(`${p.id}/${size}`); continue; }
      await mkdir(`${root}/photos/${p.participant_id}/${p.id}`, { recursive: true });
      await writeFile(`${target}.part`, Buffer.from(await blob.arrayBuffer()));
      await rename(`${target}.part`, target);
      fresh++;
    }
  }
  for (const r of (data.recordings ?? []).filter((x) => x.uploaded_at)) {
    const target = `${root}/photos/${r.participant_id}/${r.id}/voice`;
    if (await stat(target).then((s) => s.size > 0, () => false)) continue;
    const { data: blob, error } = await files.download(`${r.participant_id}/${r.id}/voice`);
    if (error) { missing.push(`${r.id}/voice`); continue; }
    await mkdir(`${root}/photos/${r.participant_id}/${r.id}`, { recursive: true });
    await writeFile(`${target}.part`, Buffer.from(await blob.arrayBuffer()));
    await rename(`${target}.part`, target);
    fresh++;
  }
  const name = `${root}/database-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  await writeFile(name, text);
  JSON.parse(await readFile(name, "utf8"));
  console.log(`Saved ${data.participants.length} participants, ${data.contributions.length} contributions and ${data.photos.filter((x) => x.uploaded_at).length} photographs (${fresh} new files).\n${name}`);
  if (missing.length) { console.error(`WARNING: ${missing.length} files could not be downloaded. Run this again: ${missing.join(", ")}`); process.exitCode = 1; }
} catch (e) {
  console.error("The backup failed:", e.message);
  process.exitCode = 1;
} finally { await sql.end(); }
