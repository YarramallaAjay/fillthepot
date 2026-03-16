import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/auth.store";
import { api } from "../lib/api";
import type { IAuthResponse } from "@fillthepot/shared";
import { ALL_TOPICS, TOPIC_COLORS } from "@fillthepot/shared";

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    topics: ["technology", "business"] as string[],
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggleTopic = (topic: string) => {
    setForm((f) => ({
      ...f,
      topics: f.topics.includes(topic) ? f.topics.filter((t) => t !== topic) : [...f.topics, topic],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.topics.length === 0) {
      setError("Select at least one topic");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await api.post<IAuthResponse>("/auth/register", form);
      setAuth(data.user, data.accessToken);

      // Save initial topic preferences
      await api.patch("/users/me/preferences", { topics: form.topics });

      navigate("/dashboard");
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-pot-bg px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🪣</div>
          <h1 className="text-3xl font-bold text-pot-text">FillThePot</h1>
          <p className="text-pot-muted mt-1">Create your personalized news pot</p>
        </div>

        <div className="card p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-900/30 border border-red-700 text-red-300 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-pot-muted mb-1">Name</label>
              <input
                type="text"
                className="input-field"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                required
                placeholder="Your name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-pot-muted mb-1">Email</label>
              <input
                type="email"
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-pot-muted mb-1">Password</label>
              <input
                type="password"
                className="input-field"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                minLength={8}
                placeholder="At least 8 characters"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-pot-muted mb-2">
                What topics fill your pot?{" "}
                <span className="text-xs text-pot-muted">({form.topics.length} selected)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_TOPICS.map((topic) => {
                  const selected = form.topics.includes(topic);
                  const color = TOPIC_COLORS[topic] ?? "#4fc3f7";
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleTopic(topic)}
                      className="px-3 py-1.5 rounded-full text-sm font-medium transition-all"
                      style={{
                        backgroundColor: selected ? color + "33" : "transparent",
                        borderColor: selected ? color : "#1e1e2e",
                        borderWidth: 1,
                        borderStyle: "solid",
                        color: selected ? color : "#64748b",
                      }}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:opacity-50"
            >
              {loading ? "Creating pot…" : "Create my pot"}
            </button>
          </form>

          <p className="text-center text-pot-muted text-sm mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-pot-accent hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
