import { requireCron } from "@/lib/server/cron";
import { getSettings } from "@/lib/server/db";
import { route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";

/** Opens the vault once the date has come, whether or not anyone visits the dashboard. */
export const GET = route(async (req) => {
  requireCron(req);
  if (!(await getSettings()).reveal_passed) return { released: false };
  await releasedKey();
  return { released: true };
});
