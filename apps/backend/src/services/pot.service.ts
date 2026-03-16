import mongoose from "mongoose";
import { Article } from "../models/Article.model";
import { PotState, type IPotStateDocument } from "../models/PotState.model";
import { User } from "../models/User.model";

export async function getPotState(userId: string): Promise<IPotStateDocument> {
  let potState = await PotState.findOne({ userId });
  if (!potState) {
    potState = await PotState.create({ userId });
  }
  return potState;
}

export async function recalculatePotState(userId: string): Promise<IPotStateDocument> {
  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");

  const potCapacity = user.preferences.potCapacity;

  // Count articles in this session (since last reset)
  const potState = await getPotState(userId);
  const dropCount = potState.sessionDropIds.length;
  const waterLevel = Math.min(dropCount / potCapacity, 1);
  const isFull = dropCount >= potCapacity;

  potState.dropCount = dropCount;
  potState.waterLevel = waterLevel;
  potState.isFull = isFull;

  if (isFull && !potState.lastFilledAt) {
    potState.lastFilledAt = new Date();
  }

  await potState.save();
  return potState;
}

export async function addArticleToPot(
  userId: string,
  articleId: mongoose.Types.ObjectId
): Promise<IPotStateDocument> {
  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");

  const potCapacity = user.preferences.potCapacity;
  const potState = await getPotState(userId);

  // Don't add duplicates
  const alreadyIn = potState.sessionDropIds.some((id) => id.equals(articleId));
  if (alreadyIn) return potState;

  potState.sessionDropIds.push(articleId);
  potState.totalArticlesFetched += 1;

  const dropCount = potState.sessionDropIds.length;
  potState.dropCount = dropCount;
  potState.waterLevel = Math.min(dropCount / potCapacity, 1);
  potState.isFull = dropCount >= potCapacity;

  if (potState.isFull && !potState.lastFilledAt) {
    potState.lastFilledAt = new Date();
  }

  await potState.save();
  return potState;
}

export async function resetPot(userId: string): Promise<IPotStateDocument> {
  const potState = await getPotState(userId);

  // Soft delete: remove articles from session but keep them in DB for history
  await Article.updateMany(
    { _id: { $in: potState.sessionDropIds } },
    { $set: { isRead: true } }
  );

  potState.sessionDropIds = [];
  potState.dropCount = 0;
  potState.waterLevel = 0;
  potState.isFull = false;
  potState.lastFilledAt = undefined;
  potState.notificationSentAt = undefined;
  potState.lastResetAt = new Date();

  await potState.save();
  return potState;
}
