import { route } from "@/lib/server/http";
import { authClient } from "@/lib/server/supabase";

export const POST = route(async () => {
  await (await authClient()).auth.signOut({ scope: "local" });
});
