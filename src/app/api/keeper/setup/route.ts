import { z } from "zod";
import { sha256 } from "@/lib/crypto";
import { db, getSettings, getVault } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { Lock, PublicKey, checkRound } from "@/lib/server/keeper";

async function authorise(token: string) {
  const s = await getSettings();
  if (!s.keeper_setup_hash || s.keeper_setup_hash !== (await sha256(token))) {
    throw new ApiError(404, "UNKNOWN_LINK", "This setup link has already been used or replaced.");
  }
  return s;
}

/** Without a vault: what the keeper is about to do. With one: creates it and uses up the link. */
export const POST = route(async (req) => {
  const { token, vault } = await body(
    req,
    z.object({ token: b64(64), vault: Lock.extend({ publicKey: PublicKey }).optional() }),
  );
  const s = await authorise(token);
  if (!vault) return { ownerName: s.owner_name, revealAt: s.reveal_at, deadline: s.deadline_at, timezone: s.timezone, replacing: !!(await getVault()) };

  if (new Date(vault.unlockAt).getTime() !== s.reveal_at.getTime()) {
    throw new ApiError(409, "DATE_CHANGED", "The reveal date was changed meanwhile. Please reload this page.");
  }
  checkRound(vault);
  await db().begin(async (tx) => {
    await tx`delete from public.vault`;
    await tx`insert into public.vault (public_key, locked_key, drand_round, unlock_at)
      values (${vault.publicKey}, ${vault.lockedKey}, ${vault.round}, ${s.reveal_at})`;
    await tx`update public.settings set keeper_setup_hash = null`;
  });
});
