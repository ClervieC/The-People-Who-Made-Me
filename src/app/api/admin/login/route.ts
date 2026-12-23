import { z } from "zod";
import { ApiError, body, route } from "@/lib/server/http";
import { authClient, getAdmin } from "@/lib/server/supabase";

export const POST = route(async (req) => {
  const input = await body(req, z.object({ email: z.email(), password: z.string().min(1).max(200) }));
  const client = await authClient();
  const { error } = await client.auth.signInWithPassword(input);
  if (error?.status === 429) throw new ApiError(429, "SLOW_DOWN", "Too many attempts. Please wait a few minutes.");
  if (error && (error.status ?? 500) >= 500) throw error;
  if (error) throw new ApiError(401, "BAD_LOGIN", "That email and password don't match.");
  if (!(await getAdmin())) {
    await client.auth.signOut();
    throw new ApiError(401, "BAD_LOGIN", "That email and password don't match.");
  }
});
