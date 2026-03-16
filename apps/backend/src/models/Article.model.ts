import mongoose, { Schema, type Document } from "mongoose";
import type { IDropPosition, IEnrichment } from "@fillthepot/shared";

export interface IArticleDocument extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  content: string;
  url: string;
  urlToImage?: string;
  source: string;
  publishedAt: Date;
  topic: string;
  isRead: boolean;
  isSaved: boolean;
  dropPosition: IDropPosition;
  enrichment?: {
    relatedArticles: Array<{ title: string; url: string; snippet: string; source?: string; urlToImage?: string }>;
    summary: string;
    enrichedAt: Date;
  };
  createdAt: Date;
}

const ArticleSchema = new Schema<IArticleDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    content: { type: String, default: "" },
    url: { type: String, required: true },
    urlToImage: String,
    source: { type: String, required: true },
    publishedAt: { type: Date, required: true },
    topic: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    isSaved: { type: Boolean, default: false },
    dropPosition: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      z: { type: Number, required: true },
      size: { type: Number, required: true },
      color: { type: String, required: true },
    },
    enrichment: {
      relatedArticles: [
        {
          title: String,
          url: String,
          snippet: String,
          source: String,
          urlToImage: String,
        },
      ],
      summary: String,
      enrichedAt: Date,
    },
  },
  { timestamps: true }
);

// Prevent duplicate articles per user
ArticleSchema.index({ userId: 1, url: 1 }, { unique: true });
ArticleSchema.index({ userId: 1, createdAt: -1 });

export const Article = mongoose.model<IArticleDocument>("Article", ArticleSchema);
