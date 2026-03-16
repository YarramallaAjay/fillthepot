import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { verifyAccessToken } from "../middleware/auth.middleware";
import { sseService } from "../services/sse.service";
import { getPotState } from "../services/pot.service";
import { User } from "../models/User.model";

const sse = new Hono();

sse.get("/pot-updates", async (c) => {
  const token = c.req.query("token");
  if (!token) return c.json({ error: "Token required" }, 401);

  let userId: string;
  try {
    const payload = verifyAccessToken(token);
    userId = payload.userId;
  } catch {
    return c.json({ error: "Invalid token" }, 401);
  }

  // Update lastActiveAt
  User.findByIdAndUpdate(userId, { lastActiveAt: new Date() }).catch(console.error);

  return streamSSE(c, async (stream) => {
    const conn = sseService.addConnection(userId, stream);

    // Send initial pot state
    try {
      const potState = await getPotState(userId);
      await stream.writeSSE({
        event: "init",
        data: JSON.stringify(potState.toObject()),
      });
    } catch (err) {
      console.error("SSE init error:", err);
    }

    stream.onAbort(() => {
      sseService.removeConnection(userId, conn);
    });

    // Keep stream open with heartbeat
    while (!stream.aborted) {
      await stream.sleep(30_000);
      if (!stream.aborted) {
        await stream
          .writeSSE({ event: "heartbeat", data: JSON.stringify({ t: Date.now() }) })
          .catch(() => {
            sseService.removeConnection(userId, conn);
          });
      }
    }
  });
});

export default sse;
