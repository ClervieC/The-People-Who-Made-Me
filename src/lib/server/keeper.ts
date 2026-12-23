import "server-only";
import { z } from "zod";
import { roundFor } from "../timelock";
import { ApiError, b64 } from "./http";

export const Lock = z.object({
  lockedKey: z.string().min(100).max(10_000).startsWith("-----BEGIN AGE ENCRYPTED FILE-----"),
  round: z.number().int().positive(),
  unlockAt: z.iso.datetime(),
});
export const PublicKey = b64(200);

export function checkRound(lock: z.infer<typeof Lock>) {
  if (lock.round !== roundFor(new Date(lock.unlockAt))) throw new ApiError(400, "INVALID", "The time lock doesn't match the date.");
}
