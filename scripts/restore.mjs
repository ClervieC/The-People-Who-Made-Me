// Puts back whatever is missing from a backup. Never changes or deletes what is already there.
//   npm run restore -- ~/memory-book-backups/database-….json
import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

const file = process.argv[2];
if (!file) { console.error("Usage: npm run restore -- <database-….json>"); process.exit(1); }
const root = dirname(file);
const raw = await readFile(file, "utf8");
const data = JSON.parse(raw);
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
const files = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } }).storage.from("photographs");
const GUARDED = ["contributions", "photos", "letters", "vault", "recordings"]; // their triggers refuse writes after the deadline

try {
  const [now] = await sql`select public_key from public.vault`;
  if (now && data.vault[0] && now.public_key !== data.vault[0].public_key) throw new Error("this backup belongs to a different vault");
  const restored = await sql.begin(async (tx) => {
    const counts = {};
    for (const t of GUARDED) await tx.unsafe(`alter table public.${t} disable trigger user`);
    if (!now && data.vault[0]) {
      // A new, empty project: take the dates and email texts from the backup too.
      await tx`delete from public.settings`;
      await tx`insert into public.settings select * from json_populate_recordset(null::public.settings, ${raw}::text::json -> 'settings')`;
    }
    for (const t of ["vault", "participants", "invitations", "contributions", "photos", "letters", "reminders", "reminder_deliveries", "recordings", "storage_alerts", "thanks_deliveries", "openings", "party_poll"]) {
      if (!data[t]) continue; // older backup
      counts[t] = (await tx.unsafe(`insert into public.${t} select * from json_populate_recordset(null::public.${t}, $1::text::json -> '${t}') on conflict do nothing`, [raw])).count;
    }
    for (const t of GUARDED) await tx.unsafe(`alter table public.${t} enable trigger user`);
    return counts;
  });
  let uploaded = 0;
  const stored = [...data.photos.map((p) => [p, ["full", "thumb"]]), ...(data.recordings ?? []).map((r) => [r, ["voice"]])];
  for (const [p, sizes] of stored.filter(([x]) => x.uploaded_at)) {
    for (const size of sizes) {
      const path = `${p.participant_id}/${p.id}/${size}`;
      if (!(await files.info(path)).error) continue;
      const { error } = await files.upload(path, await readFile(`${root}/photos/${path}`), { contentType: "application/octet-stream" });
      if (error) throw new Error(`${path}: ${error.message}`);
      uploaded++;
    }
  }
  console.log("Put back:", restored, `and ${uploaded} files.`);
} catch (e) {
  console.error("The restore failed:", e.message);
  process.exitCode = 1;
} finally { await sql.end(); }
