import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PotScene } from "../components/pot/PotScene";
import { useSSE } from "../hooks/useSSE";
import { usePotStore } from "../stores/pot.store";
import { useAuthStore } from "../stores/auth.store";
import { api } from "../lib/api";
import { TOPIC_COLORS } from "@fillthepot/shared";
import type { IArticle, IPotState } from "@fillthepot/shared";

export default function DashboardPage() {
  useSSE();

  const { user, clearAuth } = useAuthStore();
  const { potState, articles, isConnected, setArticles, setLoading } = usePotStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTopicFilter, setActiveTopicFilter] = useState<string | null>(null);

  // Load initial pot data
  useEffect(() => {
    setLoading(true);
    api
      .get<{ potState: IPotState; articles: IArticle[] }>("/pot")
      .then(({ potState, articles }) => setArticles(articles, potState))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleFetchNow = () => {
    api.post("/pot/fetch-now").catch(console.error);
  };

  const handleResetPot = () => {
    api.post<{ potState: IPotState }>("/pot/reset").catch(console.error);
  };

  const filteredArticles = activeTopicFilter
    ? articles.filter((a) => a.topic === activeTopicFilter)
    : articles;

  const fillPercent = potState ? Math.round(potState.waterLevel * 100) : 0;

  const topics = [...new Set(articles.map((a) => a.topic))];

  return (
    <div className="h-screen flex flex-col bg-pot-bg overflow-hidden">
      {/* Navbar */}
      <header className="flex items-center justify-between px-4 py-3 bg-pot-surface border-b border-pot-border z-10 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🪣</span>
          <span className="font-bold text-pot-text text-lg">FillThePot</span>
          <div className="flex items-center gap-1.5 ml-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-400" : "bg-red-400"}`} />
            <span className="text-xs text-pot-muted">{isConnected ? "live" : "offline"}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={handleFetchNow} className="btn-ghost text-sm">
            Fetch now
          </button>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="btn-ghost text-sm"
          >
            Articles ({articles.length})
          </button>
          <Link to="/settings" className="btn-ghost text-sm">Settings</Link>
          <button
            onClick={clearAuth}
            className="btn-ghost text-sm text-pot-muted"
          >
            Sign out
          </button>
          <span className="text-pot-muted text-sm">{user?.displayName}</span>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* 3D Pot Canvas — main area */}
        <div className="flex-1 relative">
          <PotScene />

          {/* Pot fill overlay */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 pointer-events-none">
            {potState && (
              <div className="bg-black/60 backdrop-blur-md border border-pot-border rounded-2xl px-5 py-3 flex items-center gap-4 pointer-events-auto">
                {/* Circular fill indicator */}
                <div className="relative w-12 h-12">
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                    <circle cx="24" cy="24" r="20" fill="none" stroke="#1e1e2e" strokeWidth="4" />
                    <circle
                      cx="24" cy="24" r="20"
                      fill="none"
                      stroke={potState.isFull ? "#ffd54f" : "#4fc3f7"}
                      strokeWidth="4"
                      strokeDasharray={`${2 * Math.PI * 20}`}
                      strokeDashoffset={`${2 * Math.PI * 20 * (1 - potState.waterLevel)}`}
                      strokeLinecap="round"
                      style={{ transition: "stroke-dashoffset 1s ease" }}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-pot-text">
                    {fillPercent}%
                  </span>
                </div>

                <div>
                  <div className="text-pot-text font-semibold text-sm">
                    {potState.dropCount} drops
                    {potState.isFull && <span className="ml-2 text-pot-gold">• Full!</span>}
                  </div>
                  <div className="text-pot-muted text-xs">{articles.filter((a) => !a.isRead).length} unread</div>
                </div>

                <button
                  onClick={handleResetPot}
                  className="text-xs text-pot-muted hover:text-red-400 transition-colors ml-2"
                >
                  Reset
                </button>
              </div>
            )}

            {potState?.isFull && (
              <div className="bg-pot-gold/20 border border-pot-gold/40 text-pot-gold text-sm rounded-xl px-4 py-2 animate-pulse-slow pointer-events-auto">
                Your pot is full! Check your articles →
              </div>
            )}
          </div>

          {/* Topic filter chips */}
          {topics.length > 0 && (
            <div className="absolute top-4 left-4 flex flex-wrap gap-1.5 max-w-xs pointer-events-auto">
              <button
                onClick={() => setActiveTopicFilter(null)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  !activeTopicFilter
                    ? "bg-pot-accent text-pot-bg"
                    : "bg-pot-border text-pot-muted hover:text-pot-text"
                }`}
              >
                All
              </button>
              {topics.map((topic) => (
                <button
                  key={topic}
                  onClick={() => setActiveTopicFilter(activeTopicFilter === topic ? null : topic)}
                  className="px-2.5 py-1 rounded-full text-xs font-medium transition-all"
                  style={{
                    backgroundColor:
                      activeTopicFilter === topic ? TOPIC_COLORS[topic] + "33" : "#1e1e2e",
                    color:
                      activeTopicFilter === topic ? TOPIC_COLORS[topic] : "#64748b",
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor:
                      activeTopicFilter === topic ? TOPIC_COLORS[topic] : "transparent",
                  }}
                >
                  {topic}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Article sidebar */}
        {sidebarOpen && (
          <div className="w-96 bg-pot-surface border-l border-pot-border flex flex-col animate-slide-up overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-pot-border shrink-0">
              <span className="font-semibold text-pot-text">
                {filteredArticles.length} articles
              </span>
              <button onClick={() => setSidebarOpen(false)} className="text-pot-muted hover:text-pot-text">
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredArticles.length === 0 ? (
                <div className="text-center py-12 text-pot-muted">
                  <div className="text-4xl mb-3">💧</div>
                  <p>No articles yet.</p>
                  <button
                    onClick={handleFetchNow}
                    className="mt-3 text-sm text-pot-accent hover:underline"
                  >
                    Fetch news now
                  </button>
                </div>
              ) : (
                filteredArticles.map((article) => (
                  <ArticleCard key={article._id} article={article} />
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ArticleCard({ article }: { article: IArticle }) {
  const color = TOPIC_COLORS[article.topic] ?? "#4fc3f7";

  return (
    <Link
      to={`/article/${article._id}`}
      className={`block rounded-xl p-3 border transition-colors hover:border-pot-accent/40 ${
        article.isRead ? "opacity-50 border-transparent" : "border-pot-border"
      } bg-pot-bg/50`}
    >
      {article.urlToImage && (
        <img
          src={article.urlToImage}
          alt=""
          className="w-full h-24 object-cover rounded-lg mb-2"
          loading="lazy"
          onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
        />
      )}
      <div
        className="text-xs font-medium mb-1 uppercase tracking-wide"
        style={{ color }}
      >
        {article.topic} · {article.source}
      </div>
      <h3 className="text-sm font-medium text-pot-text leading-snug line-clamp-2">
        {article.title}
      </h3>
      <div className="mt-1.5 flex items-center gap-2 text-xs text-pot-muted">
        <span>{new Date(article.publishedAt).toLocaleDateString()}</span>
        {article.isSaved && <span className="text-pot-gold">★ Saved</span>}
      </div>
    </Link>
  );
}
