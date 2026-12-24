import type { MetadataRoute } from "next";

/** Lets a phone or desktop keep Firefly as an app of its own. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Firefly",
    short_name: "Firefly",
    description: "Your money, from your own Firefly III.",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#0b110e",
    theme_color: "#0b110e",
    icons: [
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/app-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Transactions", url: "/transactions" },
      { name: "Budgets", url: "/budgets" },
    ],
  };
}
