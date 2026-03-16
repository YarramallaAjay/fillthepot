import { User } from "../models/User.model";
import { Article } from "../models/Article.model";
import { fetchNewsForTopic, normalizeArticles } from "./news.service";
import { addArticleToPot, getPotState } from "./pot.service";
import { sseService } from "./sse.service";
import { notificationService } from "./notification.service";

const ARTICLES_PER_TOPIC = 5;

// Track last-fetch time per user (in-memory, resets on server restart)
const lastFetchTimes = new Map<string, number>();

export async function fetchNewsForUser(userId: string): Promise<void> {
  const user = await User.findById(userId);
  if (!user) return;

  const topics = user.preferences.topics;
  if (topics.length === 0) return;

  const potState = await getPotState(userId);
  if (potState.isFull) return; // pot is full, don't add more

  let articlesAdded = 0;

  for (const topic of topics) {
    if (potState.isFull) break;

    const rawArticles = await fetchNewsForTopic(topic, ARTICLES_PER_TOPIC);
    const existingCount = potState.sessionDropIds.length + articlesAdded;
    const normalized = normalizeArticles(rawArticles, topic, existingCount, user.preferences.potCapacity);

    for (const articleData of normalized) {
      // Deduplicate by URL
      const exists = await Article.exists({ userId, url: articleData.url });
      if (exists) continue;

      let article;
      try {
        article = await Article.create({ userId, ...articleData });
      } catch (err: unknown) {
        // Duplicate key (race condition) - skip
        if ((err as { code?: number }).code === 11000) continue;
        throw err;
      }

      const updatedPot = await addArticleToPot(userId, article._id);
      articlesAdded++;

      // Broadcast drop-added SSE event
      await sseService.broadcast(userId, {
        type: "drop-added",
        data: { article: article.toObject() as never, potState: updatedPot.toObject() as never },
      });

      if (updatedPot.isFull) {
        await sseService.broadcast(userId, {
          type: "pot-full",
          data: { potState: updatedPot.toObject() as never },
        });

        // Send notifications if not sent recently (debounce 1 hour)
        const lastNotified = updatedPot.notificationSentAt?.getTime() ?? 0;
        const oneHour = 60 * 60 * 1000;
        if (Date.now() - lastNotified > oneHour) {
          await notificationService.notifyPotFull(userId, updatedPot);
        }
        break;
      }
    }
  }

  lastFetchTimes.set(userId, Date.now());
}

export function startScheduler(): void {
  // Check every 2 minutes; fetch for users whose interval has elapsed
  const CHECK_INTERVAL = 2 * 60 * 1000;

  setInterval(async () => {
    try {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const activeUsers = await User.find({ lastActiveAt: { $gte: sevenDaysAgo } }).select(
        "_id preferences"
      );

      for (const user of activeUsers) {
        const lastFetch = lastFetchTimes.get(String(user._id)) ?? 0;
        const intervalMs = (user.preferences.fetchIntervalMinutes ?? 30) * 60 * 1000;
        if (Date.now() - lastFetch >= intervalMs) {
          fetchNewsForUser(String(user._id)).catch(console.error);
        }
      }
    } catch (err) {
      console.error("Scheduler error:", err);
    }
  }, CHECK_INTERVAL);

  console.log("✅ Scheduler started (check interval: 2 min)");
}
