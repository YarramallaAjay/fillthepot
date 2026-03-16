import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { serve } from "@hono/node-server";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.routes";
import usersRoutes from "./routes/users.routes";
import articlesRoutes from "./routes/articles.routes";
import potRoutes from "./routes/pot.routes";
import notificationsRoutes from "./routes/notifications.routes";
import sseRoutes from "./routes/sse.routes";
import { startScheduler } from "./services/scheduler.service";
import { setupVapid } from "./services/notification.service";

const app = new Hono();

const CLIENT_URL = process.env.CLIENT_URL ?? "http://localhost:5173";

app.use(
  "*",
  cors({
    origin: [CLIENT_URL],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use("*", logger());

// Routes
app.route("/api/auth", authRoutes);
app.route("/api/users", usersRoutes);
app.route("/api/articles", articlesRoutes);
app.route("/api/pot", potRoutes);
app.route("/api/notifications", notificationsRoutes);
app.route("/api/sse", sseRoutes);

app.get("/health", (c) => c.json({ status: "ok", uptime: process.uptime() }));

// Connect to MongoDB and start server
const MONGODB_URI = process.env.MONGODB_URI ?? "mongodb://localhost:27017/fillthepot";
const PORT = Number(process.env.PORT ?? 3001);

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log(`✅ MongoDB connected: ${MONGODB_URI}`);

    setupVapid();
    startScheduler();

    serve({ fetch: app.fetch, port: PORT }, () => {
      console.log(`🪣  FillThePot backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err);
    process.exit(1);
  });

export default app;
