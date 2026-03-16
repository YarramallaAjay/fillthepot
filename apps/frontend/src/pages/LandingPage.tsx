import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ALL_TOPICS, TOPIC_COLORS } from "@fillthepot/shared";

// ─── Animated canvas background ──────────────────────────────────────────────

interface Drop {
  x: number;
  y: number;
  vy: number;      // velocity
  radius: number;
  color: string;
  alpha: number;
  landed: boolean;
  rippleR: number;
  rippleAlpha: number;
}

const COLORS = Object.values(TOPIC_COLORS);

function useDropCanvas(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    let rafId = 0;
    const drops: Drop[] = [];
    let w = 0, h = 0;

    const resize = () => {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const spawnDrop = () => {
      drops.push({
        x: Math.random() * w,
        y: -10,
        vy: 1.8 + Math.random() * 2.5,
        radius: 3 + Math.random() * 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        alpha: 0.7 + Math.random() * 0.3,
        landed: false,
        rippleR: 0,
        rippleAlpha: 0,
      });
    };

    // Spawn drops at random intervals
    let spawnTimer = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);

      // Dark gradient background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#040408");
      grad.addColorStop(0.5, "#080b14");
      grad.addColorStop(1, "#0a0a0f");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle aurora blobs
      for (let i = 0; i < 3; i++) {
        const bx = (w * (i + 1)) / 4;
        const by = h * 0.3;
        const gr = ctx.createRadialGradient(bx, by, 0, bx, by, w * 0.35);
        gr.addColorStop(0, i === 0 ? "rgba(79,195,247,0.06)" : i === 1 ? "rgba(124,77,255,0.05)" : "rgba(255,213,79,0.04)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, w, h);
      }

      // Spawn
      spawnTimer++;
      if (spawnTimer % 14 === 0) spawnDrop();

      // Draw and update drops
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];

        if (!d.landed) {
          // Draw elongated teardrop
          ctx.save();
          ctx.globalAlpha = d.alpha;
          ctx.fillStyle = d.color;

          // Teardrop: circle body + stretched tail above
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
          ctx.fill();

          // Tail
          ctx.beginPath();
          ctx.moveTo(d.x - d.radius * 0.5, d.y - d.radius * 0.4);
          ctx.lineTo(d.x, d.y - d.radius * 2.5);
          ctx.lineTo(d.x + d.radius * 0.5, d.y - d.radius * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Glow
          ctx.save();
          ctx.globalAlpha = d.alpha * 0.3;
          const glow = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.radius * 3);
          glow.addColorStop(0, d.color);
          glow.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.radius * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          d.y += d.vy;
          d.vy += 0.06; // gravity

          if (d.y > h * 0.72) {
            d.landed = true;
            d.rippleR = d.radius;
            d.rippleAlpha = 0.6;
          }
        } else {
          // Expand ripple
          if (d.rippleAlpha > 0) {
            ctx.save();
            ctx.globalAlpha = d.rippleAlpha;
            ctx.strokeStyle = d.color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.rippleR, 0, Math.PI * 2);
            ctx.stroke();

            // Second ring
            if (d.rippleR > 12) {
              ctx.globalAlpha = d.rippleAlpha * 0.4;
              ctx.beginPath();
              ctx.arc(d.x, d.y, d.rippleR * 1.6, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();

            d.rippleR += 1.8;
            d.rippleAlpha -= 0.012;
          } else {
            drops.splice(i, 1);
          }
        }
      }

      // "Water surface" shimmer at the bottom section
      ctx.save();
      const waterY = h * 0.72;
      const shimmerGrad = ctx.createLinearGradient(0, waterY, 0, h);
      shimmerGrad.addColorStop(0, "rgba(30,100,200,0.08)");
      shimmerGrad.addColorStop(0.3, "rgba(79,195,247,0.05)");
      shimmerGrad.addColorStop(1, "rgba(10,15,40,0.3)");
      ctx.fillStyle = shimmerGrad;
      ctx.fillRect(0, waterY, w, h - waterY);
      ctx.restore();
    };

    draw();
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);
}

// ─── Floating topic pill ──────────────────────────────────────────────────────

interface FloatingPill {
  topic: string;
  x: number;    // percent
  y: number;    // percent
  delay: number;
  duration: number;
  amplitude: number;
}

function buildFloatingPills(): FloatingPill[] {
  return ALL_TOPICS.map((topic, i) => ({
    topic,
    x: 5 + ((i * 73) % 90),
    y: 10 + ((i * 47) % 55),
    delay: (i * 0.37) % 3,
    duration: 4 + (i % 3),
    amplitude: 8 + (i % 12),
  }));
}

const FLOATING_PILLS = buildFloatingPills();

// ─── Main page ────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useDropCanvas(canvasRef);

  const [hoveredFeature, setHoveredFeature] = useState<number | null>(null);

  const features = [
    {
      icon: "💧",
      color: "#4fc3f7",
      title: "Drops = news",
      desc: "Each article arrives as an animated drop falling into your 3D pot, coloured by topic.",
    },
    {
      icon: "🔍",
      color: "#ce93d8",
      title: "Deep context",
      desc: "Click any drop — read the original side-by-side with a curated summary and related articles.",
    },
    {
      icon: "🔔",
      color: "#ffd54f",
      title: "Notify me",
      desc: "Get a browser push or email digest the moment your pot fills up.",
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#040408]">

      {/* ── Animated canvas backdrop ── */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 0 }}
      />

      {/* ── Floating topic pills (decorative, behind content) ── */}
      <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 1 }}>
        {FLOATING_PILLS.map(({ topic, x, y, delay, duration, amplitude }) => (
          <div
            key={topic}
            className="absolute text-xs font-medium px-2.5 py-1 rounded-full select-none"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              color: TOPIC_COLORS[topic],
              border: `1px solid ${TOPIC_COLORS[topic]}30`,
              backgroundColor: `${TOPIC_COLORS[topic]}12`,
              animation: `float-${topic.length % 3} ${duration}s ease-in-out ${delay}s infinite`,
              opacity: 0.55,
              // Inline keyframe via style tag is tricky; use CSS custom property trick
              animationName: "floatUpDown",
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
              animationTimingFunction: "ease-in-out",
              animationIterationCount: "infinite",
              "--amp": `${amplitude}px`,
            } as React.CSSProperties}
          >
            {topic}
          </div>
        ))}
      </div>

      {/* ── Content layer ── */}
      <div className="relative z-10">

        {/* Nav */}
        <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🪣</span>
            <span className="font-bold text-white text-lg tracking-tight">FillThePot</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-sm text-slate-400 hover:text-white transition-colors px-4 py-2 rounded-lg hover:bg-white/5"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="text-sm font-semibold px-4 py-2 rounded-lg transition-all"
              style={{
                background: "linear-gradient(135deg, #4fc3f7, #7c4dff)",
                color: "#fff",
                boxShadow: "0 0 20px rgba(79,195,247,0.25)",
              }}
            >
              Get started
            </Link>
          </div>
        </nav>

        {/* ── Hero ── */}
        <section className="max-w-4xl mx-auto px-6 pt-16 pb-20 text-center">

          {/* Animated pot icon with glow ring */}
          <div className="relative inline-block mb-10">
            <div
              className="absolute inset-0 rounded-full blur-2xl scale-150"
              style={{
                background: "radial-gradient(circle, rgba(79,195,247,0.3) 0%, rgba(124,77,255,0.2) 50%, transparent 80%)",
                animation: "pulseGlow 3s ease-in-out infinite",
              }}
            />
            <div
              className="relative text-7xl"
              style={{ animation: "potFloat 4s ease-in-out infinite" }}
            >
              🪣
            </div>
          </div>

          {/* Headline */}
          <h1
            className="font-bold text-white leading-tight mb-5"
            style={{ fontSize: "clamp(2.4rem, 6vw, 4.5rem)", letterSpacing: "-0.02em" }}
          >
            Your news,{" "}
            <span
              style={{
                background: "linear-gradient(135deg, #4fc3f7 0%, #7c4dff 50%, #ffd54f 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              drop by drop.
            </span>
          </h1>

          <p className="text-lg text-slate-400 max-w-xl mx-auto mb-10 leading-relaxed">
            Select topics. Watch your 3D pot fill with live news drops.
            Click any drop for the full story — enriched with context, history, and related reading.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="group relative px-8 py-3.5 rounded-xl font-semibold text-base text-white transition-all w-full sm:w-auto text-center overflow-hidden"
              style={{
                background: "linear-gradient(135deg, #4fc3f7, #7c4dff)",
                boxShadow: "0 0 30px rgba(79,195,247,0.3), 0 4px 20px rgba(0,0,0,0.4)",
              }}
            >
              <span className="relative z-10">Start filling your pot →</span>
              <span
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ background: "linear-gradient(135deg, #7c4dff, #4fc3f7)" }}
              />
            </Link>
            <Link
              to="/login"
              className="px-8 py-3.5 rounded-xl font-semibold text-sm text-slate-300 border border-white/10 hover:border-white/25 hover:text-white transition-all w-full sm:w-auto text-center"
              style={{ backdropFilter: "blur(12px)", background: "rgba(255,255,255,0.04)" }}
            >
              I already have a pot
            </Link>
          </div>

          {/* Subtle stats strip */}
          <div className="flex items-center justify-center gap-8 mt-12 text-sm text-slate-500">
            {["13 topic categories", "Real-time drops", "Side-by-side context"].map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-sky-500/60 inline-block" />
                {s}
              </span>
            ))}
          </div>
        </section>

        {/* ── How it works ── */}
        <section className="max-w-5xl mx-auto px-6 pb-20">
          <h2 className="text-center text-slate-500 text-xs font-semibold uppercase tracking-widest mb-10">
            How it works
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <div
                key={f.title}
                onMouseEnter={() => setHoveredFeature(i)}
                onMouseLeave={() => setHoveredFeature(null)}
                className="relative rounded-2xl p-6 border transition-all duration-300 cursor-default"
                style={{
                  borderColor: hoveredFeature === i ? f.color + "50" : "rgba(255,255,255,0.06)",
                  background:
                    hoveredFeature === i
                      ? `linear-gradient(135deg, ${f.color}10, rgba(255,255,255,0.03))`
                      : "rgba(255,255,255,0.03)",
                  transform: hoveredFeature === i ? "translateY(-4px)" : "none",
                  boxShadow:
                    hoveredFeature === i
                      ? `0 8px 40px ${f.color}20, 0 0 0 1px ${f.color}20`
                      : "none",
                }}
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl mb-4"
                  style={{ backgroundColor: f.color + "18", border: `1px solid ${f.color}25` }}
                >
                  {f.icon}
                </div>
                <h3 className="font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>

                {/* Step number */}
                <span
                  className="absolute top-4 right-5 text-xs font-bold tabular-nums"
                  style={{ color: f.color + "60" }}
                >
                  0{i + 1}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Topics marquee ── */}
        <section className="pb-24 overflow-hidden">
          <h2 className="text-center text-slate-500 text-xs font-semibold uppercase tracking-widest mb-8">
            Choose your topics
          </h2>

          {/* Two rows scrolling in opposite directions */}
          <div className="space-y-3">
            {[ALL_TOPICS.slice(0, 7), ALL_TOPICS.slice(7)].map((row, ri) => (
              <div
                key={ri}
                className="flex gap-3"
                style={{
                  animation: `marquee${ri % 2 === 0 ? "Left" : "Right"} 28s linear infinite`,
                  width: "max-content",
                }}
              >
                {/* Duplicate for seamless loop */}
                {[...row, ...row, ...row].map((topic, i) => (
                  <div
                    key={`${topic}-${i}`}
                    className="flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium"
                    style={{
                      color: TOPIC_COLORS[topic],
                      borderColor: TOPIC_COLORS[topic] + "40",
                      borderWidth: 1,
                      borderStyle: "solid",
                      backgroundColor: TOPIC_COLORS[topic] + "12",
                    }}
                  >
                    {topic}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* ── Final CTA ── */}
        <section className="pb-28 text-center px-6">
          <div
            className="inline-block max-w-xl w-full rounded-3xl px-8 py-10 border"
            style={{
              borderColor: "rgba(79,195,247,0.15)",
              background: "linear-gradient(135deg, rgba(79,195,247,0.06), rgba(124,77,255,0.06))",
              backdropFilter: "blur(20px)",
              boxShadow: "0 0 60px rgba(79,195,247,0.08)",
            }}
          >
            <div className="text-4xl mb-4" style={{ animation: "potFloat 4s ease-in-out infinite" }}>🪣</div>
            <h2 className="text-2xl font-bold text-white mb-3">Ready to fill your pot?</h2>
            <p className="text-slate-400 text-sm mb-6">
              Pick your topics and your first drops will arrive in seconds.
            </p>
            <Link
              to="/register"
              className="inline-block px-8 py-3 rounded-xl font-semibold text-white transition-all"
              style={{
                background: "linear-gradient(135deg, #4fc3f7, #7c4dff)",
                boxShadow: "0 0 24px rgba(79,195,247,0.3)",
              }}
            >
              Create your pot →
            </Link>
          </div>
        </section>

      </div>

      {/* ── Global animation styles ── */}
      <style>{`
        @keyframes floatUpDown {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(calc(-1 * var(--amp, 10px))); }
        }
        @keyframes potFloat {
          0%, 100% { transform: translateY(0px) rotate(-2deg); }
          50% { transform: translateY(-12px) rotate(2deg); }
        }
        @keyframes pulseGlow {
          0%, 100% { opacity: 0.6; transform: scale(1.5); }
          50% { opacity: 1; transform: scale(1.7); }
        }
        @keyframes marqueeLeft {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.333%); }
        }
        @keyframes marqueeRight {
          0% { transform: translateX(-33.333%); }
          100% { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
