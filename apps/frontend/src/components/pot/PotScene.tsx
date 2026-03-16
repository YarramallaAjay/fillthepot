import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { PotRenderer } from "./PotRenderer";
import { usePotStore } from "../../stores/pot.store";

export function PotScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<PotRenderer | null>(null);
  const navigate = useNavigate();

  const articles = usePotStore((s) => s.articles);
  const potState = usePotStore((s) => s.potState);

  // Initialize renderer once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new PotRenderer(canvas);
    renderer.onDropClick = (articleId) => {
      navigate(`/article/${articleId}`);
    };
    rendererRef.current = renderer;

    // ResizeObserver to handle container size changes
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        renderer.resize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(canvas.parentElement!);

    return () => {
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [navigate]);

  // Sync articles → drops
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    // Add any new drops
    for (const article of articles) {
      renderer.addDrop(article);
    }
  }, [articles]);

  // Sync water level
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !potState) return;
    renderer.setWaterLevel(potState.waterLevel);
  }, [potState?.waterLevel]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block cursor-pointer"
      style={{ background: "transparent" }}
    />
  );
}
