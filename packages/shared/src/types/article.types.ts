export interface IDropPosition {
  x: number;
  y: number;
  z: number;
  size: number;
  color: string;
}

export interface IRelatedArticle {
  title: string;
  url: string;
  snippet: string;
  source?: string;
  urlToImage?: string;
}

export interface IEnrichment {
  relatedArticles: IRelatedArticle[];
  summary: string;
  enrichedAt: string;
}

export interface IArticle {
  _id: string;
  userId: string;
  title: string;
  description: string;
  content: string;
  url: string;
  urlToImage?: string;
  source: string;
  publishedAt: string;
  topic: string;
  isRead: boolean;
  isSaved: boolean;
  dropPosition: IDropPosition;
  enrichment?: IEnrichment;
  createdAt: string;
}

export interface IEnrichedResult {
  article: IArticle;
  relatedArticles: IRelatedArticle[];
  summary: string;
}
