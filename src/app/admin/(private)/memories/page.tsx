import { redirect } from "next/navigation";
import { Memories } from "@/components/admin/memories";
import { getSettings } from "@/lib/server/db";

export default async function Page() {
  if (!(await getSettings()).reveal_passed) redirect("/admin");
  return <Memories />;
}
