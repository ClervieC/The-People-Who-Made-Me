import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { getAdmin } from "@/lib/server/supabase";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return <LoginForm />;
}
