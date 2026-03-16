import { Hono } from "hono";
import { User } from "../models/User.model";
import { notificationService } from "../services/notification.service";
import { authMiddleware } from "../middleware/auth.middleware";

const notifications = new Hono();

// Public: return VAPID public key for browser subscription setup
notifications.get("/vapid-key", (c) => {
  const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
  return c.json({ publicKey });
});

notifications.use("*", authMiddleware);

notifications.post("/subscribe", async (c) => {
  const { userId } = c.get("jwtPayload");
  const body = await c.req.json();
  const { subscription, userAgent } = body as {
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
    userAgent?: string;
  };

  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return c.json({ error: "Invalid push subscription" }, 400);
  }

  const user = await User.findById(userId);
  if (!user) return c.json({ error: "User not found" }, 404);

  // Remove existing entry for this endpoint, then add fresh
  user.pushSubscriptions = user.pushSubscriptions.filter(
    (s) => s.endpoint !== subscription.endpoint
  );
  user.pushSubscriptions.push({
    endpoint: subscription.endpoint,
    keys: subscription.keys,
    userAgent,
  });
  user.preferences.pushNotifications = true;
  await user.save();

  return c.json({ message: "Subscribed" });
});

notifications.delete("/subscribe", async (c) => {
  const { userId } = c.get("jwtPayload");
  const body = await c.req.json();
  const { endpoint } = body as { endpoint: string };

  await User.findByIdAndUpdate(userId, {
    $pull: { pushSubscriptions: { endpoint } },
  });

  return c.json({ message: "Unsubscribed" });
});

notifications.post("/test", async (c) => {
  const { userId } = c.get("jwtPayload");
  await notificationService.sendTestNotification(userId);
  return c.json({ message: "Test notification sent" });
});

export default notifications;
