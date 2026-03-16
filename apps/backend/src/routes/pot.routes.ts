import { Hono } from "hono";
import { getPotState, resetPot } from "../services/pot.service";
import { fetchNewsForUser } from "../services/scheduler.service";
import { sseService } from "../services/sse.service";
import { Article } from "../models/Article.model";
import { authMiddleware } from "../middleware/auth.middleware";

const pot = new Hono();

pot.use("*", authMiddleware);

pot.get("/", async (c) => {
  const { userId } = c.get("jwtPayload");
  const potState = await getPotState(userId);

  // Populate the first 50 drops for initial load
  const articles = await Article.find({ _id: { $in: potState.sessionDropIds } })
    .sort({ createdAt: -1 })
    .limit(50)
    .select("title topic dropPosition isRead isSaved publishedAt source urlToImage url");

  return c.json({ potState, articles });
});

pot.post("/reset", async (c) => {
  const { userId } = c.get("jwtPayload");
  const potState = await resetPot(userId);

  await sseService.broadcast(userId, {
    type: "pot-reset",
    data: { potState: potState.toObject() as never },
  });

  return c.json({ potState });
});

pot.post("/fetch-now", async (c) => {
  const { userId } = c.get("jwtPayload");
  // Trigger immediately (non-blocking)
  fetchNewsForUser(userId).catch(console.error);
  return c.json({ message: "Fetch triggered" });
});

export default pot;
