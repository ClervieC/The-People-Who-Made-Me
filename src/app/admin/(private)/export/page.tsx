import { redirect } from "next/navigation";
import { ExportPage } from "@/components/admin/export-page";
import { getSettings } from "@/lib/server/db";

export default async function Page() {
  if (!(await getSettings()).reveal_passed) redirect("/admin");
  return <ExportPage />;
}
