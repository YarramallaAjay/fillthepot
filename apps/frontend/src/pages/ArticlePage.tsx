import { useParams, useNavigate } from "react-router-dom";
import { useArticleEnrichment } from "../hooks/useArticleEnrichment";
import { usePotStore } from "../stores/pot.store";
import { api } from "../lib/api";
import { TOPIC_COLORS } from "@fillthepot/shared";
import type { IArticle } from "@fillthepot/shared";

export default function ArticlePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, isLoading, error } = useArticleEnrichment(id);
  const toggleSave = usePotStore((s) => s.toggleSave);

  const handleSave = async () => {
    if (!id) return;
    await api.patch(`/articles/${id}/save`);
    toggleSave(id);
  };

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-pot-bg">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-pot-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-pot-muted text-sm">Enriching article…</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="h-screen flex items-center justify-center bg-pot-bg">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error ?? "Article not found"}</p>
          <button onClick={() => navigate(-1)} className="btn-ghost">← Back</button>
        </div>
      </div>
    );
  }

  const { article, relatedArticles, summary } = data;
  const topicColor = TOPIC_COLORS[article.topic] ?? "#4fc3f7";

  return (
    <div className="min-h-screen bg-pot-bg">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-pot-surface border-b border-pot-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="btn-ghost text-sm">
            ← Back
          </button>
          <span
            className="text-xs font-medium uppercase tracking-wide px-2 py-0.5 rounded"
            style={{ backgroundColor: topicColor + "22", color: topicColor }}
          >
            {article.topic}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleSave} className="btn-ghost text-sm">
            {article.isSaved ? "★ Saved" : "☆ Save"}
          </button>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost text-sm"
          >
            Open original ↗
          </a>
        </div>
      </div>

      {/* Split view */}
      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
        {/* Left: Original article */}
        <div className="space-y-5">
          <div className="text-xs text-pot-muted font-medium uppercase tracking-wide">
            Original Article
          </div>

          {article.urlToImage && (
            <img
              src={article.urlToImage}
              alt={article.title}
              className="w-full rounded-xl object-cover max-h-64"
              onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
            />
          )}

          <div>
            <h1 className="text-2xl font-bold text-pot-text leading-snug">{article.title}</h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-pot-muted">
              <span>{article.source}</span>
              <span>·</span>
              <span>{new Date(article.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
            </div>
          </div>

          {article.description && (
            <p className="text-pot-text text-base leading-relaxed font-medium border-l-2 pl-4" style={{ borderColor: topicColor }}>
              {article.description}
            </p>
          )}

          {article.content && (
            <p className="text-pot-muted text-sm leading-relaxed">{article.content}</p>
          )}

          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-pot-accent hover:underline"
          >
            Read full article on {article.source} ↗
          </a>
        </div>

        {/* Right: Enriched context */}
        <div className="space-y-5">
          <div className="text-xs text-pot-muted font-medium uppercase tracking-wide">
            Curated Context
          </div>

          {/* AI Summary */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-pot-accent mb-3">Summary</h2>
            <div className="text-pot-text text-sm leading-relaxed whitespace-pre-line">
              {summary}
            </div>
          </div>

          {/* Related articles */}
          {relatedArticles.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-pot-text">Related Reading</h2>
              {relatedArticles.map((rel, i) => (
                <a
                  key={i}
                  href={rel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="card p-4 block hover:border-pot-accent/40 transition-colors group"
                >
                  <div className="flex gap-3">
                    {rel.urlToImage && (
                      <img
                        src={rel.urlToImage}
                        alt=""
                        className="w-16 h-16 object-cover rounded-lg shrink-0"
                        onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
                      />
                    )}
                    <div>
                      <h3 className="text-sm font-medium text-pot-text group-hover:text-pot-accent transition-colors leading-snug line-clamp-2">
                        {rel.title}
                      </h3>
                      {rel.snippet && (
                        <p className="text-xs text-pot-muted mt-1 line-clamp-2">{rel.snippet}</p>
                      )}
                      {rel.source && (
                        <span className="text-xs text-pot-muted mt-1 block">{rel.source} ↗</span>
                      )}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
