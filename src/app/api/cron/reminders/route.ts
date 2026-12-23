import { requireCron } from "@/lib/server/cron";
import { route } from "@/lib/server/http";
import { sendDueReminders } from "@/lib/server/reminders";
import { warnIfFull } from "@/lib/server/storage";

export const maxDuration = 300;

export const GET = route(async (req) => {
  requireCron(req);
  // A problem here must never hold back the reminders.
  const storagePercent = await warnIfFull().catch((e) => {
    console.error("Storage could not be checked:", e instanceof Error ? e.message : e);
    return null;
  });
  return { ...(await sendDueReminders()), storagePercent };
});
