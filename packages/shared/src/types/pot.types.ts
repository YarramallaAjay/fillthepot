import type { IArticle } from "./article.types";

export interface IPotState {
  _id: string;
  userId: string;
  waterLevel: number;
  dropCount: number;
  isFull: boolean;
  lastFilledAt?: string;
  lastResetAt?: string;
  notificationSentAt?: string;
  totalArticlesFetched: number;
  sessionDropIds: string[];
  updatedAt: string;
}

export type SSEEvent =
  | { type: "init"; data: IPotState }
  | { type: "drop-added"; data: { article: IArticle; potState: IPotState } }
  | { type: "pot-full"; data: { potState: IPotState } }
  | { type: "pot-reset"; data: { potState: IPotState } }
  | { type: "heartbeat"; data: { t: number } };
