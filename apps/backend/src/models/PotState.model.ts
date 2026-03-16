import mongoose, { Schema, type Document } from "mongoose";

export interface IPotStateDocument extends Document {
  userId: mongoose.Types.ObjectId;
  waterLevel: number;
  dropCount: number;
  isFull: boolean;
  lastFilledAt?: Date;
  lastResetAt?: Date;
  notificationSentAt?: Date;
  totalArticlesFetched: number;
  sessionDropIds: mongoose.Types.ObjectId[];
  updatedAt: Date;
}

const PotStateSchema = new Schema<IPotStateDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    waterLevel: { type: Number, default: 0, min: 0, max: 1 },
    dropCount: { type: Number, default: 0 },
    isFull: { type: Boolean, default: false },
    lastFilledAt: Date,
    lastResetAt: Date,
    notificationSentAt: Date,
    totalArticlesFetched: { type: Number, default: 0 },
    sessionDropIds: [{ type: Schema.Types.ObjectId, ref: "Article" }],
  },
  { timestamps: true }
);

PotStateSchema.index({ userId: 1 }, { unique: true });

export const PotState = mongoose.model<IPotStateDocument>("PotState", PotStateSchema);
