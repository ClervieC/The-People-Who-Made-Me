import { z } from "zod";
import { sha256 } from "@/lib/crypto";
import { getSettings, getVault } from "@/lib/server/db";
import { ApiError, b64, body, route } from "@/lib/server/http";
import { setSession, verify } from "@/lib/server/session";

export const POST = route(async (req) => {
  const { nonce, ticket } = await body(req, z.object({ nonce: b64(64), ticket: z.string().max(500) }));
  const t = verify<{ hash: string }>("challenge", ticket);
  if (!t || t.hash !== (await sha256(nonce))) throw new ApiError(403, "WRONG_KEY", "This recovery file belongs to a different vault.");
  await setSession("keeper", {}, 60 * 60);
  const [s, vault] = await Promise.all([getSettings(), getVault()]);
  return {
    ownerName: s.owner_name, timezone: s.timezone, revealAt: s.reveal_at, deadline: s.deadline_at,
    revealPassed: s.reveal_passed, unlockAt: vault!.unlock_at, released: !!vault!.released_key,
  };
});
