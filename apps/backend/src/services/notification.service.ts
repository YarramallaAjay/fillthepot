import webpush from "web-push";
import nodemailer from "nodemailer";
import { User } from "../models/User.model";
import { Article } from "../models/Article.model";
import { PotState } from "../models/PotState.model";
import type { IPotStateDocument } from "../models/PotState.model";

let vapidConfigured = false;

export function setupVapid(): void {
  const pubKey = process.env.VAPID_PUBLIC_KEY;
  const privKey = process.env.VAPID_PRIVATE_KEY;
  const mailto = process.env.VAPID_MAILTO ?? "mailto:admin@example.com";

  if (pubKey && privKey) {
    webpush.setVapidDetails(mailto, pubKey, privKey);
    vapidConfigured = true;
    console.log("✅ VAPID keys configured");
  } else {
    console.warn("⚠️  VAPID keys not set — push notifications disabled");
  }
}

function getMailTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

function generateEmailHTML(
  displayName: string,
  dropCount: number,
  topArticles: Array<{ title: string; url: string; source: string }>
): string {
  const articleList = topArticles
    .map(
      (a) =>
        `<li style="margin-bottom:8px"><a href="${a.url}" style="color:#4fc3f7;text-decoration:none">${a.title}</a> <span style="color:#888;font-size:12px">— ${a.source}</span></li>`
    )
    .join("");

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="background:#0f0f0f;color:#e0e0e0;font-family:sans-serif;padding:32px;max-width:600px;margin:0 auto">
  <h1 style="color:#4fc3f7;font-size:28px;margin-bottom:4px">🪣 Your pot is full!</h1>
  <p style="color:#888;margin-top:0">Hello ${displayName} — you have <strong style="color:#fff">${dropCount} news drops</strong> waiting.</p>
  <h2 style="color:#fff;font-size:18px;margin-top:24px">Top stories</h2>
  <ul style="padding-left:20px;line-height:1.8">${articleList}</ul>
  <hr style="border-color:#333;margin:32px 0">
  <p style="color:#555;font-size:12px">Open <a href="${process.env.CLIENT_URL}" style="color:#4fc3f7">FillThePot</a> to read your curated news.</p>
</body>
</html>`;
}

class NotificationService {
  async notifyPotFull(userId: string, potState: IPotStateDocument): Promise<void> {
    const user = await User.findById(userId);
    if (!user) return;

    // Push notification
    if (vapidConfigured && user.preferences.pushNotifications && user.pushSubscriptions.length > 0) {
      const payload = JSON.stringify({
        title: "Your news pot is full! 🪣",
        body: `${potState.dropCount} articles are waiting for you`,
        icon: "/icon-192.png",
        badge: "/badge.png",
        url: "/",
      });

      const dead: string[] = [];
      for (const sub of user.pushSubscriptions) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
            payload
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          if (statusCode === 410 || statusCode === 404) {
            dead.push(sub.endpoint);
          }
        }
      }
      // Remove expired subscriptions
      if (dead.length > 0) {
        user.pushSubscriptions = user.pushSubscriptions.filter(
          (s) => !dead.includes(s.endpoint)
        );
        await user.save();
      }
    }

    // Email notification
    if (user.preferences.emailNotifications) {
      const emailTo = user.notificationEmail || user.email;
      const transporter = getMailTransporter();
      if (transporter) {
        const topArticles = await Article.find({ _id: { $in: potState.sessionDropIds } })
          .sort({ publishedAt: -1 })
          .limit(5)
          .select("title url source");

        await transporter.sendMail({
          from: `"FillThePot" <${process.env.GMAIL_USER}>`,
          to: emailTo,
          subject: `Your news pot is full (${potState.dropCount} articles)`,
          html: generateEmailHTML(
            user.displayName,
            potState.dropCount,
            topArticles.map((a) => ({ title: a.title, url: a.url, source: a.source }))
          ),
        });
      }
    }

    // Mark notification as sent
    await PotState.findByIdAndUpdate(potState._id, { notificationSentAt: new Date() });
  }

  async sendTestNotification(userId: string): Promise<void> {
    const user = await User.findById(userId);
    if (!user) return;

    if (vapidConfigured && user.pushSubscriptions.length > 0) {
      const payload = JSON.stringify({
        title: "FillThePot Test 🧪",
        body: "Push notifications are working!",
        icon: "/icon-192.png",
        url: "/",
      });

      for (const sub of user.pushSubscriptions) {
        await webpush
          .sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
            payload
          )
          .catch(console.error);
      }
    }
  }
}

export const notificationService = new NotificationService();
