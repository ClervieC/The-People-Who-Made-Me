import { randomBytes, seal, sha256, toB64 } from "@/lib/crypto";
import { getVault } from "@/lib/server/db";
import { ApiError, route } from "@/lib/server/http";
import { sign } from "@/lib/server/session";

/** The keeper signs in by opening a random value sealed to the vault. */
export const POST = route(async () => {
  const vault = await getVault();
  if (!vault) throw new ApiError(409, "NO_VAULT", "The vault hasn't been created yet.");
  const nonce = randomBytes(32);
  return {
    sealed: await seal(vault.public_key, nonce, "keeper-login"),
    ticket: sign("challenge", { hash: await sha256(toB64(nonce)) }, 300),
  };
});
