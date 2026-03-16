import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { IUser } from "@fillthepot/shared";

interface AuthState {
  user: IUser | null;
  accessToken: string | null;
  setAuth: (user: IUser, token: string) => void;
  updateUser: (user: IUser) => void;
  clearAuth: () => void;
  refreshToken: () => Promise<string | null>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,

      setAuth: (user, accessToken) => set({ user, accessToken }),

      updateUser: (user) => set({ user }),

      clearAuth: () => {
        set({ user: null, accessToken: null });
        fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${get().accessToken}` },
          credentials: "include",
        }).catch(console.error);
      },

      refreshToken: async () => {
        try {
          const res = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "include",
          });
          if (!res.ok) {
            set({ user: null, accessToken: null });
            return null;
          }
          const data = (await res.json()) as { accessToken: string };
          set({ accessToken: data.accessToken });
          return data.accessToken;
        } catch {
          set({ user: null, accessToken: null });
          return null;
        }
      },
    }),
    {
      name: "fillthepot-auth",
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken }),
    }
  )
);
