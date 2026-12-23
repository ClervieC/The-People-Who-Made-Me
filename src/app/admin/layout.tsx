import type { Metadata } from "next";

/** Its own manifest, so a home-screen shortcut made here opens the dashboard and not the public page. */
export const metadata: Metadata = {
  manifest: "/admin.webmanifest",
  appleWebApp: { title: "30 ans admin", capable: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
