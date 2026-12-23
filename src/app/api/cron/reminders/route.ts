import { requireCron } from "@/lib/server/cron";
import { route } from "@/lib/server/http";
import { sendDueReminders } from "@/lib/server/reminders";

export const maxDuration = 300;

export const GET = route(async (req) => {
  requireCron(req);
  return sendDueReminders();
});
