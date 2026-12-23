import { db, getSettings, getVault } from "@/lib/server/db";
import { ApiError, body, route } from "@/lib/server/http";
import { Lock, checkRound } from "@/lib/server/keeper";
import { requireKeeper } from "@/lib/server/session";

/** The only way to bring the reveal forward. */
export const POST = route(async (req) => {
  await requireKeeper();
  const lock = await body(req, Lock);
  checkRound(lock);
  const [s, vault] = await Promise.all([getSettings(), getVault()]);
  const at = new Date(lock.unlockAt);
  if (vault?.released_key) throw new ApiError(409, "ALREADY_REVEALED", "The memories have already been revealed.");
  if (at < s.deadline_at) throw new ApiError(400, "INVALID", "The reveal can't come before the deadline.");
  if (at.getTime() < Date.now()) throw new ApiError(400, "INVALID", "Choose a date in the future.");
  await db().begin(async (tx) => {
    await tx`update public.vault set locked_key = ${lock.lockedKey}, drand_round = ${lock.round}, unlock_at = ${at}`;
    await tx`update public.settings set reveal_at = ${at}`;
  });
});
