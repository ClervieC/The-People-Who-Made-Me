import { z } from "zod";
import { getSettings } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { release } from "@/lib/server/reveal";
import { requireKeeper } from "@/lib/server/session";

/** Backup for the time lock: usable only after the reveal date. */
export const POST = route(async (req) => {
  await requireKeeper();
  if (!(await getSettings()).reveal_passed) throw new ApiError(403, "NOT_REVEALED", "The reveal date hasn't arrived yet.");
  const { privateKey } = await body(req, z.object({ privateKey: b64(400) }));
  await release(privateKey);
});
