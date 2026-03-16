# FillThePot 🪣

A multi-user news aggregation app where articles arrive as animated 3D water drops that fill a ceramic pot. Click any drop to open the article in a side-by-side enriched view with context, summary, and related reading. Get notified when your pot is full.

## Tech Stack

| Layer | Tech |
|-------|------|
| Runtime | Bun 1.3.0 |
| Frontend | React 18 + Vite + Three.js + Tailwind CSS + Zustand |
| Backend | Bun + Hono v4 |
| Database | MongoDB + Mongoose 8 |
| Auth | JWT (access + HttpOnly refresh cookie) |
| 3D | Three.js LatheGeometry + GLSL ShaderMaterial |
| Real-time | Server-Sent Events (SSE) |
| News | NewsAPI.org |
| Push | Web Push (VAPID) + Service Worker |
| Email | Nodemailer (Gmail SMTP) |

## Quick Start

### 1. Install dependencies
```bash
bun install
```

### 2. Configure environment
```bash
cp .env.example apps/backend/.env
# Edit apps/backend/.env and fill in your keys:
#   NEWS_API_KEY      — from https://newsapi.org (free tier)
#   JWT_ACCESS_SECRET / JWT_REFRESH_SECRET — any random strings
#   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY   — run: npx web-push generate-vapid-keys
#   GMAIL_USER / GMAIL_APP_PASSWORD        — Google App Password (optional)
#   OPENAI_API_KEY                          — optional, for AI summaries
```

### 3. Start MongoDB
```bash
mongod --dbpath /usr/local/var/mongodb
# or with Docker:
docker run -d -p 27017:27017 --name fillthepot-mongo mongo:7
```

### 4. Run dev servers
```bash
bun run dev
```
This starts:
- Backend on http://localhost:3001
- Frontend on http://localhost:5173

## Features

- **3D Pot** — LatheGeometry ceramic pot with animated water shader. Articles drop in as glowing spheres colored by topic.
- **Click to read** — Click any drop (or use the sidebar) to open the article in a split view: original article left, curated context right.
- **Enrichment** — Related articles fetched from DuckDuckGo + NewsAPI, plus AI summary (extractive by default, GPT-3.5 with OpenAI key).
- **Real-time** — SSE stream pushes new drops to your browser instantly as the scheduler fetches.
- **Notifications** — Browser push notification + Gmail email digest when pot fills.
- **Auth** — JWT with automatic token refresh.

## Project Structure

```
fillthepot/
├── apps/
│   ├── backend/    # Bun + Hono API
│   └── frontend/  # React + Vite + Three.js
└── packages/
    └── shared/    # TypeScript types (used by both)
```

## API Reference

| Method | Path | Purpose |
|--------|------|---------|
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Login |
| GET | /api/pot | Current pot state + articles |
| POST | /api/pot/fetch-now | Trigger manual news fetch |
| POST | /api/pot/reset | Empty the pot |
| GET | /api/articles/:id/enrich | Enriched article with context |
| GET | /api/sse/pot-updates | Real-time SSE stream |

## Customization

- **Topics**: Edit `ALL_TOPICS` in `packages/shared/src/types/user.types.ts`
- **Pot colors**: Edit `TOPIC_COLORS` in the same file
- **Fetch interval**: Set per-user in Settings (5 min to 24 hours)
- **Pot capacity**: Set per-user in Settings (5 to 100 drops)
