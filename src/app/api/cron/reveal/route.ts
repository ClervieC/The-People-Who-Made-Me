import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/server/env";
import { getSettings } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { releasedKey } from "@/lib/server/reveal";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Opens the vault once the date has come, whether or not anyone visits the dashboard. */
export const GET = route(async (req) => {
  const given = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${env("CRON_SECRET")}`))) throw new ApiError(401, "NO_ACCESS", "Not allowed.");
  if (!(await getSettings()).reveal_passed) return { released: false };
  await releasedKey();
  return { released: true };
});
