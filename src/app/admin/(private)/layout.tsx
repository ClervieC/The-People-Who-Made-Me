import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/nav";
import { getSettings, getVault } from "@/lib/server/db";
import { getAdmin } from "@/lib/server/supabase";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await getAdmin())) redirect("/admin/login");
  const [s, vault] = await Promise.all([getSettings(), getVault()]);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-8 print:m-0 print:max-w-none print:p-0">
      <AdminNav revealed={s.reveal_passed && !!vault} />
      <main>{children}</main>
    </div>
  );
}
