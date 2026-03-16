import { create } from "zustand";
import type { IArticle, IPotState } from "@fillthepot/shared";

interface PotState {
  potState: IPotState | null;
  articles: IArticle[];
  isConnected: boolean;
  isLoading: boolean;

  setPotState: (state: IPotState) => void;
  addDrop: (article: IArticle) => void;
  setPotFull: (potState: IPotState) => void;
  resetPot: (potState: IPotState) => void;
  setArticles: (articles: IArticle[], potState: IPotState) => void;
  markRead: (articleId: string) => void;
  toggleSave: (articleId: string) => void;
  setConnected: (connected: boolean) => void;
  setLoading: (loading: boolean) => void;
}

export const usePotStore = create<PotState>((set) => ({
  potState: null,
  articles: [],
  isConnected: false,
  isLoading: false,

  setPotState: (potState) => set({ potState }),

  addDrop: (article) =>
    set((state) => ({
      articles: state.articles.some((a) => a._id === article._id)
        ? state.articles
        : [article, ...state.articles],
    })),

  setPotFull: (potState) => set({ potState }),

  resetPot: (potState) => set({ potState, articles: [] }),

  setArticles: (articles, potState) => set({ articles, potState }),

  markRead: (articleId) =>
    set((state) => ({
      articles: state.articles.map((a) =>
        a._id === articleId ? { ...a, isRead: true } : a
      ),
    })),

  toggleSave: (articleId) =>
    set((state) => ({
      articles: state.articles.map((a) =>
        a._id === articleId ? { ...a, isSaved: !a.isSaved } : a
      ),
    })),

  setConnected: (isConnected) => set({ isConnected }),
  setLoading: (isLoading) => set({ isLoading }),
}));
