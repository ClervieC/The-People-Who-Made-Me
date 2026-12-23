import { redirect } from "next/navigation";
import { PrintBook } from "@/components/admin/print-book";
import { getSettings } from "@/lib/server/db";

export default async function Page() {
  if (!(await getSettings()).reveal_passed) redirect("/admin");
  return <PrintBook />;
}
