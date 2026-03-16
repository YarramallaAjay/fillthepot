import { Article, type IArticleDocument } from "../models/Article.model";
import type { IEnrichedResult, IRelatedArticle } from "@fillthepot/shared";

const DDG_BASE = "https://api.duckduckgo.com";

interface DDGTopic {
  Text: string;
  FirstURL: string;
  Icon?: { URL: string };
}

interface DDGResponse {
  RelatedTopics?: Array<DDGTopic | { Topics?: DDGTopic[]; Name?: string }>;
  AbstractText?: string;
  AbstractURL?: string;
}

function extractKeywords(title: string, description: string): string {
  // Simple extraction: take meaningful words from title, filter stop words
  const stopWords = new Set([
    "a","an","the","and","or","but","in","on","at","to","for","of","with","by","from",
    "is","are","was","were","be","been","being","have","has","had","do","does","did",
    "will","would","could","should","may","might","can","this","that","these","those",
    "it","its","he","she","they","we","i","you","not","no","so","as","if","then",
    "than","when","where","who","which","how","what","why","after","before","about",
    "up","down","out","over","under","again","further","more","most","some","any",
    "all","both","each","few","other","such","own","same","new","first","last",
    "says","said","report","according","news","latest","breaking",
  ]);

  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stopWords.has(w));

  const unique = [...new Set(words)].slice(0, 4);
  return unique.join(" ") || title.slice(0, 50);
}

async function fetchFromDuckDuckGo(query: string): Promise<IRelatedArticle[]> {
  try {
    const url = `${DDG_BASE}/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1&skip_disambig=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as DDGResponse;

    const results: IRelatedArticle[] = [];

    if (data.AbstractText && data.AbstractURL) {
      results.push({
        title: query,
        url: data.AbstractURL,
        snippet: data.AbstractText.slice(0, 300),
        source: "DuckDuckGo",
      });
    }

    if (data.RelatedTopics) {
      for (const item of data.RelatedTopics.slice(0, 6)) {
        const topic = item as DDGTopic;
        if (topic.Text && topic.FirstURL) {
          results.push({
            title: topic.Text.slice(0, 100),
            url: topic.FirstURL,
            snippet: topic.Text.slice(0, 300),
            source: "DuckDuckGo",
            urlToImage: topic.Icon?.URL || undefined,
          });
        }
      }
    }

    return results.slice(0, 4);
  } catch (err) {
    console.error("DuckDuckGo fetch failed:", err);
    return [];
  }
}

async function fetchRelatedFromNewsAPI(query: string): Promise<IRelatedArticle[]> {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) return [];

  try {
    const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&sortBy=relevancy&pageSize=5&language=en&apiKey=${apiKey}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as {
      status: string;
      articles: Array<{
        title: string;
        url: string;
        description: string | null;
        source: { name: string };
        urlToImage: string | null;
      }>;
    };

    if (data.status !== "ok") return [];

    return data.articles
      .filter((a) => a.title && a.url && !a.title.includes("[Removed]"))
      .map((a) => ({
        title: a.title,
        url: a.url,
        snippet: a.description ?? "",
        source: a.source.name,
        urlToImage: a.urlToImage ?? undefined,
      }))
      .slice(0, 3);
  } catch {
    return [];
  }
}

function extractiveSummary(text: string, keywords: string): string {
  if (!text || text.length < 100) return text || "No content available.";

  const kwList = keywords.toLowerCase().split(" ");
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [];

  const scored = sentences.map((sent) => {
    const lower = sent.toLowerCase();
    const score = kwList.reduce((acc, kw) => acc + (lower.includes(kw) ? 1 : 0), 0);
    return { sent: sent.trim(), score };
  });

  const top = scored
    .filter((s) => s.sent.length > 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.sent);

  return top.length > 0 ? top.join(" ") : sentences.slice(0, 2).join(" ");
}

async function generateWithOpenAI(article: IArticleDocument, keywords: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return extractiveSummary(article.content, keywords);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "user",
            content: `Summarize this news article in 3 concise bullet points, focusing on: who, what, why it matters.\n\nTitle: ${article.title}\nDescription: ${article.description}\nContent: ${article.content?.slice(0, 1500)}`,
          },
        ],
        max_tokens: 250,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? extractiveSummary(article.content, keywords);
  } catch {
    return extractiveSummary(article.content, keywords);
  }
}

export async function enrichArticle(articleId: string, userId: string): Promise<IEnrichedResult> {
  const article = await Article.findOne({ _id: articleId, userId });
  if (!article) throw new Error("Article not found");

  // Return cached enrichment if fresh (< 24h)
  if (article.enrichment?.enrichedAt) {
    const ageMs = Date.now() - new Date(article.enrichment.enrichedAt).getTime();
    if (ageMs < 24 * 60 * 60 * 1000) {
      return {
        article: article.toObject() as never,
        relatedArticles: article.enrichment.relatedArticles,
        summary: article.enrichment.summary,
      };
    }
  }

  const keywords = extractKeywords(article.title, article.description);

  // Fetch related articles in parallel
  const [ddgResults, newsApiResults] = await Promise.all([
    fetchFromDuckDuckGo(keywords),
    fetchRelatedFromNewsAPI(keywords),
  ]);

  // Merge and deduplicate by URL
  const seen = new Set<string>();
  const relatedArticles: IRelatedArticle[] = [];
  for (const item of [...ddgResults, ...newsApiResults]) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      relatedArticles.push(item);
    }
  }

  const summary = await generateWithOpenAI(article, keywords);

  article.enrichment = {
    relatedArticles: relatedArticles.slice(0, 5),
    summary,
    enrichedAt: new Date(),
  };
  await article.save();

  return {
    article: article.toObject() as never,
    relatedArticles: article.enrichment.relatedArticles,
    summary,
  };
}
