import mongoose, { Schema, type Document } from "mongoose";
import type { IUserPreferences, IPushSubscription } from "@fillthepot/shared";

export interface IUserDocument extends Document {
  email: string;
  passwordHash: string;
  displayName: string;
  notificationEmail?: string;
  preferences: IUserPreferences;
  pushSubscriptions: IPushSubscription[];
  refreshToken?: string;
  lastActiveAt: Date;
  createdAt: Date;
}

const UserSchema = new Schema<IUserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true, trim: true },
    notificationEmail: { type: String, lowercase: true, trim: true },
    preferences: {
      topics: { type: [String], default: ["technology", "business"] },
      fetchIntervalMinutes: { type: Number, default: 30, min: 5, max: 1440 },
      potCapacity: { type: Number, default: 20, min: 5, max: 100 },
      emailNotifications: { type: Boolean, default: false },
      pushNotifications: { type: Boolean, default: false },
    },
    pushSubscriptions: [
      {
        endpoint: String,
        keys: { p256dh: String, auth: String },
        userAgent: String,
      },
    ],
    refreshToken: { type: String },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

UserSchema.index({ email: 1 }, { unique: true });

export const User = mongoose.model<IUserDocument>("User", UserSchema);
