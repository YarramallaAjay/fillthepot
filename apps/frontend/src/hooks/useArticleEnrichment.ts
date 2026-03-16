import { useState, useEffect } from "react";
import { api } from "../lib/api";
import type { IEnrichedResult } from "@fillthepot/shared";
import { usePotStore } from "../stores/pot.store";

export function useArticleEnrichment(articleId: string | undefined) {
  const [data, setData] = useState<IEnrichedResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const markRead = usePotStore((s) => s.markRead);

  useEffect(() => {
    if (!articleId) return;
    setIsLoading(true);
    setError(null);

    api
      .get<IEnrichedResult>(`/articles/${articleId}/enrich`)
      .then((result) => {
        setData(result);
        markRead(articleId);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [articleId]);

  return { data, isLoading, error };
}
