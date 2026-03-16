import { Hono } from "hono";
import { User } from "../models/User.model";
import { authMiddleware } from "../middleware/auth.middleware";

const users = new Hono();

users.use("*", authMiddleware);

users.get("/me", async (c) => {
  const { userId } = c.get("jwtPayload");
  const user = await User.findById(userId).select("-passwordHash -refreshToken");
  if (!user) return c.json({ error: "User not found" }, 404);
  return c.json({ user });
});

users.patch("/me", async (c) => {
  const { userId } = c.get("jwtPayload");
  const body = await c.req.json();
  const allowed = ["displayName", "notificationEmail"];
  const update: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) update[key] = body[key];
  }
  const user = await User.findByIdAndUpdate(userId, update, { new: true }).select(
    "-passwordHash -refreshToken"
  );
  return c.json({ user });
});

users.patch("/me/preferences", async (c) => {
  const { userId } = c.get("jwtPayload");
  const body = await c.req.json();
  const allowedPrefs = [
    "topics",
    "fetchIntervalMinutes",
    "potCapacity",
    "emailNotifications",
    "pushNotifications",
  ];
  const update: Record<string, unknown> = {};
  for (const key of allowedPrefs) {
    if (key in body) update[`preferences.${key}`] = body[key];
  }
  const user = await User.findByIdAndUpdate(userId, { $set: update }, { new: true }).select(
    "-passwordHash -refreshToken"
  );
  return c.json({ user });
});

users.delete("/me", async (c) => {
  const { userId } = c.get("jwtPayload");
  await User.findByIdAndDelete(userId);
  return c.json({ message: "Account deleted" });
});

export default users;
