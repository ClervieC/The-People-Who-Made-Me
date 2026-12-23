import "server-only";
import { db, getSettings } from "./db";
import { sendStorageAlert } from "./email";

const LEVELS = [90, 70];

/** How full the file storage is, everyone together. */
export async function storageUsage() {
  const limitGb = Number(process.env.STORAGE_LIMIT_GB) || 1; // Supabase's free plan
  const [{ bytes }] = await db()`select coalesce(sum((metadata->>'size')::bigint), 0)::float8 as bytes from storage.objects`;
  return { percent: Math.round((bytes / (limitGb * 1e9)) * 100), limitGb };
}

/** Emails the owner once at 70 % and once at 90 %. */
export async function warnIfFull() {
  const { percent, limitGb } = await storageUsage();
  // After an upgrade or a clean-up, the same level may warn again.
  await db()`delete from public.storage_alerts where percent > ${percent}`;
  const level = LEVELS.find((l) => percent >= l);
  if (!level) return percent;
  const claimed = await db()`insert into public.storage_alerts (percent) values (${level}) on conflict do nothing returning 1`;
  if (!claimed.length) return percent;
  try {
    const settings = await getSettings();
    const owners = await db()<{ email: string }[]>`select u.email from auth.users u join public.admin_users a on a.user_id = u.id where u.email is not null`;
    if (!owners.length) throw new Error("No administrator has an email address.");
    for (const { email } of owners) await sendStorageAlert(email, percent, limitGb, settings);
  } catch (e) {
    await db()`delete from public.storage_alerts where percent = ${level}`;
    throw e;
  }
  return percent;
}
