"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/brand";
import { api } from "@/lib/client/api";

export function AdminNav({ revealed }: { revealed: boolean }) {
  const path = usePathname();
  const links = [["/admin", "People"], ["/admin/party", "Party poll"], ["/admin/settings", "Settings"], ...(revealed ? [["/admin/memories", "The Memories"], ["/admin/export", "Export & print"], ["/admin/thanks", "Thank you"]] : [])];
  return (
    <header className="mb-8 flex flex-wrap items-center gap-x-7 border-b border-sky py-3 print:hidden">
      <Brand />
      <nav className="flex flex-wrap gap-x-5" aria-label="Main">
        {links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={`inline-flex min-h-11 items-center ${path === href ? "font-semibold underline decoration-pink decoration-2 underline-offset-8" : "hover:text-raspberry"}`}>{label}</Link>)}
      </nav>
      <button className="link ml-auto min-h-11" onClick={async () => { await api("admin/logout", "POST", {}).catch(() => {}); location.assign("/admin/login"); }}>Sign out</button>
    </header>
  );
}
