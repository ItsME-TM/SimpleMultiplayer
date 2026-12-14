import type { MetadataRoute } from "next";

/**
 * Web app manifest (served at /manifest.webmanifest and linked from every page by Next).
 * "standalone" makes the installed app open in its own window with no browser address bar.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Simple Multiplayer",
    short_name: "Multiplayer",
    description: "Play 30+ two-player games with a friend in real time.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#06101c",
    theme_color: "#06101c",
    categories: ["games", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
