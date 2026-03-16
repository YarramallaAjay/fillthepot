import { Hono } from "hono";
import { Article } from "../models/Article.model";
import { PotState } from "../models/PotState.model";
import { enrichArticle } from "../services/enrichment.service";
import { authMiddleware } from "../middleware/auth.middleware";

const articles = new Hono();

articles.use("*", authMiddleware);

articles.get("/", async (c) => {
  const { userId } = c.get("jwtPayload");
  const page = Number(c.req.query("page") ?? 1);
  const limit = Math.min(Number(c.req.query("limit") ?? 50), 100);
  const topic = c.req.query("topic");

  // Only return articles in the current pot session
  const potState = await PotState.findOne({ userId });
  const sessionIds = potState?.sessionDropIds ?? [];

  const filter: Record<string, unknown> = { _id: { $in: sessionIds } };
  if (topic) filter.topic = topic;

  const [articlesData, total] = await Promise.all([
    Article.find(filter)
      .sort({ publishedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("-enrichment"),
    Article.countDocuments(filter),
  ]);

  return c.json({ articles: articlesData, total, page, limit });
});

articles.get("/saved", async (c) => {
  const { userId } = c.get("jwtPayload");
  const page = Number(c.req.query("page") ?? 1);
  const limit = 20;

  const [savedArticles, total] = await Promise.all([
    Article.find({ userId, isSaved: true })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("-enrichment"),
    Article.countDocuments({ userId, isSaved: true }),
  ]);

  return c.json({ articles: savedArticles, total, page, limit });
});

articles.get("/:id", async (c) => {
  const { userId } = c.get("jwtPayload");
  const article = await Article.findOne({ _id: c.req.param("id"), userId });
  if (!article) return c.json({ error: "Article not found" }, 404);
  return c.json({ article });
});

articles.get("/:id/enrich", async (c) => {
  const { userId } = c.get("jwtPayload");
  try {
    const result = await enrichArticle(c.req.param("id"), userId);
    return c.json(result);
  } catch (err) {
    console.error("Enrichment error:", err);
    return c.json({ error: "Failed to enrich article" }, 500);
  }
});

articles.patch("/:id/read", async (c) => {
  const { userId } = c.get("jwtPayload");
  const article = await Article.findOneAndUpdate(
    { _id: c.req.param("id"), userId },
    { isRead: true },
    { new: true }
  );
  if (!article) return c.json({ error: "Article not found" }, 404);
  return c.json({ article });
});

articles.patch("/:id/save", async (c) => {
  const { userId } = c.get("jwtPayload");
  const article = await Article.findOne({ _id: c.req.param("id"), userId });
  if (!article) return c.json({ error: "Article not found" }, 404);
  article.isSaved = !article.isSaved;
  await article.save();
  return c.json({ article });
});

export default articles;
