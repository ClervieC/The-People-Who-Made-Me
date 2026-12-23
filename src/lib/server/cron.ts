import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./env";
import { ApiError } from "./http";

const digest = (s: string) => createHash("sha256").update(s).digest();

export function requireCron(req: Request) {
  const given = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${env("CRON_SECRET")}`))) throw new ApiError(401, "NO_ACCESS", "Not allowed.");
}
