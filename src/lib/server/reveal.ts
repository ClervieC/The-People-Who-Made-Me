import "server-only";
import { keysMatch } from "../crypto";
import { openTimeLock } from "../timelock";
import { db, getSettings, getVault } from "./db";
import { ApiError } from "./http";

/**
 * Returns the vault's private key, or refuses. Called by the reveal job and by
 * every route that serves memories. Before the reveal there are two barriers:
 * this date check, and the time lock, which no code here can open early.
 */
export async function releasedKey(): Promise<string> {
  const settings = await getSettings();
  if (!settings.reveal_passed) {
    throw new ApiError(403, "NOT_REVEALED", "The memories are still sealed until the reveal date.");
  }
  const vault = await getVault();
  if (!vault) throw new ApiError(409, "NO_VAULT", "The vault was never set up.");
  if (vault.released_key) return vault.released_key;

  let key: string;
  try {
    key = await openTimeLock(vault.locked_key);
  } catch (e) {
    console.error("Time lock could not be opened:", e instanceof Error ? e.message : e);
    throw new ApiError(
      503,
      "TIME_LOCK_UNAVAILABLE",
      "The time lock hasn't opened yet. Try again in a minute. If it keeps failing, your keeper can release the vault with their recovery file.",
    );
  }
  return release(key);
}

export async function release(privateKey: string): Promise<string> {
  const vault = await getVault();
  if (!vault || !(await keysMatch(vault.public_key, privateKey))) {
    throw new ApiError(400, "WRONG_KEY", "This recovery file belongs to a different vault.");
  }
  // The database refuses this update before the reveal date.
  await db()`update public.vault set released_key = ${privateKey}, released_at = now()`;
  return privateKey;
}
