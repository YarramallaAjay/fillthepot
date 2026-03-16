import { useEffect, useRef } from "react";
import { useAuthStore } from "../stores/auth.store";
import { usePotStore } from "../stores/pot.store";
import type { IArticle, IPotState } from "@fillthepot/shared";

export function useSSE() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { addDrop, setPotFull, resetPot, setPotState, setConnected } = usePotStore();
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!accessToken) return;

    const connect = () => {
      const es = new EventSource(`/api/sse/pot-updates?token=${accessToken}`);
      esRef.current = es;

      es.onopen = () => setConnected(true);

      es.onerror = () => {
        setConnected(false);
        es.close();
        // Reconnect after 5s
        setTimeout(connect, 5000);
      };

      es.addEventListener("init", (e: MessageEvent) => {
        const potState = JSON.parse(e.data as string) as IPotState;
        setPotState(potState);
      });

      es.addEventListener("drop-added", (e: MessageEvent) => {
        const { article, potState } = JSON.parse(e.data as string) as {
          article: IArticle;
          potState: IPotState;
        };
        addDrop(article);
        setPotState(potState);
      });

      es.addEventListener("pot-full", (e: MessageEvent) => {
        const { potState } = JSON.parse(e.data as string) as { potState: IPotState };
        setPotFull(potState);
      });

      es.addEventListener("pot-reset", (e: MessageEvent) => {
        const { potState } = JSON.parse(e.data as string) as { potState: IPotState };
        resetPot(potState);
      });
    };

    connect();

    return () => {
      esRef.current?.close();
      esRef.current = null;
      setConnected(false);
    };
  }, [accessToken]);
}
