import { redirect } from "next/navigation";
import { ThanksPage } from "@/components/admin/thanks-page";
import { getSettings } from "@/lib/server/db";

export default async function Page() {
  if (!(await getSettings()).reveal_passed) redirect("/admin");
  return <ThanksPage />;
}
