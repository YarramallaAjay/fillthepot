import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/auth.store";
import { api } from "../lib/api";
import { ALL_TOPICS, TOPIC_COLORS } from "@fillthepot/shared";
import type { IUser } from "@fillthepot/shared";
import { usePushNotifications } from "../hooks/usePushNotifications";

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuthStore();
  const { isSupported, permission, isSubscribed, isLoading: pushLoading, subscribe, unsubscribe } = usePushNotifications();

  const [prefs, setPrefs] = useState({
    topics: user?.preferences.topics ?? [],
    fetchIntervalMinutes: user?.preferences.fetchIntervalMinutes ?? 30,
    potCapacity: user?.preferences.potCapacity ?? 20,
    emailNotifications: user?.preferences.emailNotifications ?? false,
    pushNotifications: user?.preferences.pushNotifications ?? false,
  });
  const [notificationEmail, setNotificationEmail] = useState(user?.notificationEmail ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const toggleTopic = (topic: string) => {
    setPrefs((p) => ({
      ...p,
      topics: p.topics.includes(topic) ? p.topics.filter((t) => t !== topic) : [...p.topics, topic],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const [updatedUser] = await Promise.all([
        api.patch<{ user: IUser }>("/users/me", { notificationEmail }).then((r) => r.user),
        api.patch("/users/me/preferences", prefs),
      ]);
      updateUser(updatedUser);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotification = () => {
    api.post("/notifications/test").catch(console.error);
  };

  return (
    <div className="min-h-screen bg-pot-bg">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <button onClick={() => navigate(-1)} className="btn-ghost text-sm">← Back</button>
          <h1 className="text-2xl font-bold text-pot-text">Settings</h1>
        </div>

        <div className="space-y-6">
          {/* Topics */}
          <section className="card p-6">
            <h2 className="text-lg font-semibold text-pot-text mb-4">Topics</h2>
            <p className="text-sm text-pot-muted mb-4">Choose what fills your pot</p>
            <div className="flex flex-wrap gap-2">
              {ALL_TOPICS.map((topic) => {
                const selected = prefs.topics.includes(topic);
                const color = TOPIC_COLORS[topic] ?? "#4fc3f7";
                return (
                  <button
                    key={topic}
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
          </section>

          {/* Fetch interval */}
          <section className="card p-6">
            <h2 className="text-lg font-semibold text-pot-text mb-4">Fetch Interval</h2>
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-pot-muted">
                <span>Every {prefs.fetchIntervalMinutes} minutes</span>
              </div>
              <input
                type="range"
                min={5}
                max={1440}
                step={5}
                value={prefs.fetchIntervalMinutes}
                onChange={(e) => setPrefs({ ...prefs, fetchIntervalMinutes: Number(e.target.value) })}
                className="w-full accent-pot-accent"
              />
              <div className="flex justify-between text-xs text-pot-muted">
                <span>5 min</span><span>24 hours</span>
              </div>
            </div>
          </section>

          {/* Pot capacity */}
          <section className="card p-6">
            <h2 className="text-lg font-semibold text-pot-text mb-4">Pot Capacity</h2>
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-pot-muted">
                <span>{prefs.potCapacity} drops</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={prefs.potCapacity}
                onChange={(e) => setPrefs({ ...prefs, potCapacity: Number(e.target.value) })}
                className="w-full accent-pot-accent"
              />
              <div className="flex justify-between text-xs text-pot-muted">
                <span>5</span><span>100</span>
              </div>
            </div>
          </section>

          {/* Notifications */}
          <section className="card p-6">
            <h2 className="text-lg font-semibold text-pot-text mb-4">Notifications</h2>

            {/* Browser push */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-sm font-medium text-pot-text">Browser Push</div>
                  <div className="text-xs text-pot-muted">
                    {isSupported
                      ? permission === "granted"
                        ? isSubscribed ? "Subscribed" : "Permission granted, not subscribed"
                        : "Click to enable"
                      : "Not supported in this browser"}
                  </div>
                </div>
                {isSupported && (
                  <button
                    onClick={isSubscribed ? unsubscribe : subscribe}
                    disabled={pushLoading}
                    className={`text-sm px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      isSubscribed
                        ? "bg-green-900/40 text-green-400 hover:bg-red-900/40 hover:text-red-400"
                        : "btn-primary"
                    }`}
                  >
                    {pushLoading ? "…" : isSubscribed ? "Disable" : "Enable"}
                  </button>
                )}
              </div>
              {isSubscribed && (
                <button onClick={handleTestNotification} className="text-xs text-pot-muted hover:text-pot-text">
                  Send test notification
                </button>
              )}
            </div>

            {/* Email */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="emailNotif"
                  checked={prefs.emailNotifications}
                  onChange={(e) => setPrefs({ ...prefs, emailNotifications: e.target.checked })}
                  className="accent-pot-accent"
                />
                <label htmlFor="emailNotif" className="text-sm font-medium text-pot-text">
                  Email digest
                </label>
              </div>
              {prefs.emailNotifications && (
                <input
                  type="email"
                  className="input-field text-sm"
                  placeholder="Notification email (optional, uses account email)"
                  value={notificationEmail}
                  onChange={(e) => setNotificationEmail(e.target.value)}
                />
              )}
            </div>
          </section>

          <button
            onClick={handleSave}
            disabled={saving}
            className="btn-primary w-full disabled:opacity-50"
          >
            {saving ? "Saving…" : saved ? "Saved!" : "Save settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
