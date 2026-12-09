import type { TopicItem } from "./types";

export const DEFAULT_TOPICS: TopicItem[] = [
  {
    id: "ai-gemini",
    label: "AI & Gemini",
    query: "Gemini AI OR OpenAI OR LLM",
    lens: "all",
  },
  {
    id: "surabaya",
    label: "Surabaya",
    query: "Surabaya OR Jawa Timur",
    lens: "id",
  },
  {
    id: "proxmox-homelab",
    label: "Homelab",
    query: "Proxmox OR Docker OR self-hosted",
    lens: "tech",
  },
  {
    id: "indonesia",
    label: "Indonesia",
    query: "Indonesia ekonomi kebijakan",
    lens: "id",
  },
  {
    id: "geopolitik",
    label: "Geopolitik",
    query: "geopolitics OR Middle East OR Indo-Pacific",
    lens: "global",
  },
  {
    id: "android-tech",
    label: "Android & Dev",
    query: "Android OR Next.js OR Cloudflare",
    lens: "tech",
  },
];

export const SUGGESTED_TOPICS: TopicItem[] = [
  { id: "bitcoin-market", label: "Crypto & Emas", query: "Bitcoin OR harga emas", lens: "all" },
  { id: "startup-id", label: "Startup ID", query: "startup Indonesia teknologi", lens: "id" },
  { id: "cybersecurity", label: "Cybersecurity", query: "cybersecurity vulnerability zero-day", lens: "tech" },
  { id: "film-cinema", label: "Film & Series", query: "film bioskop OR cinema release", lens: "all" },
];
