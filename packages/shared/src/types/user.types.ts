export interface IUserPreferences {
  topics: string[];
  fetchIntervalMinutes: number;
  potCapacity: number;
  emailNotifications: boolean;
  pushNotifications: boolean;
}

export interface IPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}

export interface IUser {
  _id: string;
  email: string;
  displayName: string;
  notificationEmail?: string;
  preferences: IUserPreferences;
  pushSubscriptions: IPushSubscription[];
  lastActiveAt: string;
  createdAt: string;
}

export interface IAuthResponse {
  user: IUser;
  accessToken: string;
}

export const ALL_TOPICS = [
  "technology",
  "business",
  "finance",
  "science",
  "health",
  "sports",
  "entertainment",
  "politics",
  "world",
  "environment",
  "crypto",
  "ai",
  "space",
] as const;

export type Topic = (typeof ALL_TOPICS)[number];

export const TOPIC_COLORS: Record<string, string> = {
  technology: "#4fc3f7",
  business: "#81c784",
  finance: "#ffd54f",
  science: "#ce93d8",
  health: "#ef9a9a",
  sports: "#80cbc4",
  entertainment: "#ffab91",
  politics: "#90a4ae",
  world: "#a5d6a7",
  environment: "#66bb6a",
  crypto: "#ff8f00",
  ai: "#7c4dff",
  space: "#1a237e",
};
