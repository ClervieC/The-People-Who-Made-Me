import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The People Who Made Me", short_name: "30 ans", start_url: "/",
    // A normal browser tab, so the page saved on the device is found again.
    display: "browser", background_color: "#ffffff", theme_color: "#ffffff",
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
