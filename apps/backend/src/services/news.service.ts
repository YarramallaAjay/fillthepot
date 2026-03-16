import { TOPIC_COLORS } from "@fillthepot/shared";
import type { IDropPosition } from "@fillthepot/shared";

const NEWS_API_BASE = "https://newsapi.org/v2";

interface NewsAPIArticle {
  title: string;
  description: string | null;
  content: string | null;
  url: string;
  urlToImage: string | null;
  source: { id: string | null; name: string };
  publishedAt: string;
}

interface NewsAPIResponse {
  status: string;
  totalResults: number;
  articles: NewsAPIArticle[];
}

export interface NormalizedArticle {
  title: string;
  description: string;
  content: string;
  url: string;
  urlToImage?: string;
  source: string;
  publishedAt: Date;
  topic: string;
  dropPosition: IDropPosition;
}

const TOPIC_QUERY_MAP: Record<string, string> = {
  technology: "technology",
  business: "business",
  finance: "finance OR stock market OR investing",
  science: "science",
  health: "health OR medicine",
  sports: "sports",
  entertainment: "entertainment",
  politics: "politics",
  world: "world news",
  environment: "climate OR environment",
  crypto: "cryptocurrency OR bitcoin OR blockchain",
  ai: "artificial intelligence OR machine learning",
  space: "space OR NASA OR SpaceX",
};

function computeDropPosition(index: number, total: number, topic: string, potCapacity: number): IDropPosition {
  const angle = (index / Math.max(total, 1)) * Math.PI * 2;
  const radius = 0.3 + Math.random() * 0.45;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  // y = fill level proportional to position in pot
  const y = -0.6 + (index / Math.max(potCapacity - 1, 1)) * 1.2;
  const size = 0.05 + Math.random() * 0.06;
  const color = TOPIC_COLORS[topic] ?? "#4fc3f7";
  return { x, y, z, size, color };
}

export async function fetchNewsForTopic(topic: string, pageSize = 10): Promise<NewsAPIArticle[]> {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) {
    console.warn("NEWS_API_KEY not set — using mock data");
    return getMockArticles(topic, pageSize);
  }

  const query = TOPIC_QUERY_MAP[topic] ?? topic;
  const url = `${NEWS_API_BASE}/everything?q=${encodeURIComponent(query)}&sortBy=publishedAt&pageSize=${pageSize}&language=en&apiKey=${apiKey}`;

  try {
    const res = await fetch(url);
    const data = (await res.json()) as NewsAPIResponse;
    if (data.status !== "ok") {
      console.error("NewsAPI error:", data);
      return getMockArticles(topic, pageSize);
    }
    return data.articles.filter((a) => a.title && a.url && !a.title.includes("[Removed]"));
  } catch (err) {
    console.error("NewsAPI fetch failed:", err);
    return getMockArticles(topic, pageSize);
  }
}

export function normalizeArticles(
  rawArticles: NewsAPIArticle[],
  topic: string,
  existingCount: number,
  potCapacity: number
): NormalizedArticle[] {
  return rawArticles.map((a, i) => ({
    title: a.title,
    description: a.description ?? "",
    content: a.content ?? a.description ?? "",
    url: a.url,
    urlToImage: a.urlToImage ?? undefined,
    source: a.source.name,
    publishedAt: new Date(a.publishedAt),
    topic,
    dropPosition: computeDropPosition(existingCount + i, existingCount + rawArticles.length, topic, potCapacity),
  }));
}

// Mock articles for development without NewsAPI key
function getMockArticles(topic: string, count: number): NewsAPIArticle[] {
  const mockData: Record<string, string[]> = {
    technology: [
      "Apple announces M4 Ultra chip with breakthrough performance",
      "Google DeepMind achieves new AI reasoning benchmark",
      "Meta launches next-gen AR glasses for developers",
      "Quantum computing milestone: 1000-qubit processor unveiled",
      "OpenAI releases new model with improved code generation",
    ],
    finance: [
      "Gold prices surge to record highs amid global uncertainty",
      "Federal Reserve signals potential rate cuts in 2026",
      "S&P 500 hits new all-time high on strong earnings",
      "Silver and platinum demand rises with green energy transition",
      "Bitcoin institutional adoption reaches new peak",
    ],
    science: [
      "Scientists discover new mechanism for cellular aging",
      "James Webb telescope captures earliest galaxy formation",
      "Breakthrough in fusion energy: net positive output achieved",
      "New species of deep-sea creature discovered",
      "CRISPR therapy shows promise in treating genetic diseases",
    ],
  };

  const titles = mockData[topic] ?? [`${topic} news story`];
  return Array.from({ length: Math.min(count, 5) }, (_, i) => ({
    title: titles[i % titles.length] ?? `${topic} update ${i + 1}`,
    description: `Latest developments in ${topic}. This article covers recent events and their implications.`,
    content: `Detailed coverage of the latest ${topic} developments. Experts weigh in on what this means for the industry and consumers alike.`,
    url: `https://example.com/${topic}/${Date.now()}-${i}`,
    urlToImage: null,
    source: { id: null, name: "FillThePot Demo" },
    publishedAt: new Date(Date.now() - i * 3600000).toISOString(),
  }));
}
