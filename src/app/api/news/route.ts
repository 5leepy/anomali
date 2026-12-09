import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_TOPICS } from "@/lib/default-topics";
import { buildDiscoverFeed, searchTopicNews } from "@/lib/news-engine";
import type { LensFilter, NewsApiResponse, TimeRange, TopicItem } from "@/lib/types";

function parseLens(val: string | null): LensFilter {
  if (val === "id" || val === "global" || val === "tech" || val === "all") {
    return val;
  }
  return "all";
}

function parseTimeRange(val: string | null): TimeRange {
  if (val === "24h" || val === "7d" || val === "30d") {
    return val;
  }
  return "7d";
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mode = searchParams.get("mode") || "search";
  const query = (searchParams.get("q") || "").trim();
  const lens = parseLens(searchParams.get("lens"));
  const timeRange = parseTimeRange(searchParams.get("range"));
  const topicLabel = (searchParams.get("label") || "").trim() || undefined;

  try {
    if (mode === "discover") {
      let topics: TopicItem[] = DEFAULT_TOPICS;
      const rawTopics = searchParams.get("topics");
      if (rawTopics) {
        try {
          const parsed = JSON.parse(rawTopics) as TopicItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            topics = parsed
              .filter((t) => t && typeof t.query === "string" && t.query.trim())
              .slice(0, 6);
          }
        } catch {
          // Fallback to default topics
        }
      }

      const articles = await buildDiscoverFeed({ topics, timeRange });
      const payload: NewsApiResponse = {
        query: "discover",
        lens: "all",
        timeRange,
        articles,
        fetchedAt: new Date().toISOString(),
      };

      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      });
    }

    if (!query) {
      return NextResponse.json(
        { error: "Parameter 'q' wajib diisi untuk pencarian topik." },
        { status: 400 }
      );
    }

    const articles = await searchTopicNews({
      query,
      lens,
      timeRange,
      topicLabel,
    });

    const payload: NewsApiResponse = {
      query,
      lens,
      timeRange,
      articles,
      fetchedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=240, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    console.error("[/api/news] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil berita. Coba lagi sebentar." },
      { status: 500 }
    );
  }
}
