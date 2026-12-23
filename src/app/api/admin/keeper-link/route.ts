import { newLinkSecret, sha256 } from "@/lib/crypto";
import { db } from "@/lib/server/db";
import { appUrl } from "@/lib/server/env";
import { ApiError, route } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/supabase";

/** One-time link for the keeper. A new one replaces the last. */
export const POST = route(async () => {
  await requireAdmin();
  const [used] = await db()`select 1 from public.contributions limit 1`;
  if (used) throw new ApiError(409, "VAULT_IN_USE", "Contributions are already sealed to this vault, so it can't be replaced.");
  const token = newLinkSecret();
  await db()`update public.settings set keeper_setup_hash = ${await sha256(token)}`;
  return { url: `${appUrl()}/keeper#${token}` };
});
