import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ANOMALI — Focused News Reader",
    short_name: "ANOMALI",
    description:
      "Personal topic-focused news reader & clean Discover feed tanpa clickbait.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F5F1",
    theme_color: "#163020",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
