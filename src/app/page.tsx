import { connection } from "next/server";
import { Landing } from "@/components/landing";
import { getSettings } from "@/lib/server/db";
import { deadlineDay } from "@/lib/server/email";

export default async function Home() {
  await connection();
  const s = await getSettings();
  return <Landing deadline={{ en: deadlineDay(s, "en"), fr: deadlineDay(s, "fr") }} />;
}
