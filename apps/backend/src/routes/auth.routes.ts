import { Hono } from "hono";
import { setCookie, getCookie, deleteCookie } from "hono/cookie";
import bcrypt from "bcryptjs";
import { User } from "../models/User.model";
import { PotState } from "../models/PotState.model";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  authMiddleware,
} from "../middleware/auth.middleware";

const auth = new Hono();

auth.post("/register", async (c) => {
  const body = await c.req.json();
  const { email, password, displayName } = body;

  if (!email || !password || !displayName) {
    return c.json({ error: "email, password, and displayName are required" }, 400);
  }
  if (password.length < 8) {
    return c.json({ error: "Password must be at least 8 characters" }, 400);
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return c.json({ error: "Email already in use" }, 409);

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, passwordHash, displayName });

  // Create initial pot state
  await PotState.create({ userId: user._id });

  const payload = { userId: String(user._id), email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  user.refreshToken = refreshToken;
  await user.save();

  setCookie(c, "refreshToken", refreshToken, {
    httpOnly: true,
    sameSite: "Strict",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });

  const { passwordHash: _, refreshToken: __, ...safeUser } = user.toObject();
  return c.json({ user: safeUser, accessToken }, 201);
});

auth.post("/login", async (c) => {
  const body = await c.req.json();
  const { email, password } = body;

  if (!email || !password) {
    return c.json({ error: "email and password are required" }, 400);
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return c.json({ error: "Invalid credentials" }, 401);

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return c.json({ error: "Invalid credentials" }, 401);

  user.lastActiveAt = new Date();
  const payload = { userId: String(user._id), email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  user.refreshToken = refreshToken;
  await user.save();

  setCookie(c, "refreshToken", refreshToken, {
    httpOnly: true,
    sameSite: "Strict",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });

  const { passwordHash: _, refreshToken: __, ...safeUser } = user.toObject();
  return c.json({ user: safeUser, accessToken });
});

auth.post("/logout", authMiddleware, async (c) => {
  const { userId } = c.get("jwtPayload");
  await User.findByIdAndUpdate(userId, { $unset: { refreshToken: 1 } });
  deleteCookie(c, "refreshToken", { path: "/" });
  return c.json({ message: "Logged out" });
});

auth.post("/refresh", async (c) => {
  const token = getCookie(c, "refreshToken");
  if (!token) return c.json({ error: "No refresh token" }, 401);

  try {
    const payload = verifyRefreshToken(token);
    const user = await User.findById(payload.userId);
    if (!user || user.refreshToken !== token) {
      return c.json({ error: "Invalid refresh token" }, 401);
    }

    const newAccessToken = signAccessToken({ userId: String(user._id), email: user.email });
    return c.json({ accessToken: newAccessToken });
  } catch {
    return c.json({ error: "Invalid or expired refresh token" }, 401);
  }
});

auth.get("/me", authMiddleware, async (c) => {
  const { userId } = c.get("jwtPayload");
  const user = await User.findById(userId).select("-passwordHash -refreshToken");
  if (!user) return c.json({ error: "User not found" }, 404);
  return c.json({ user });
});

export default auth;
