"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { StaticGlobe } from "./static-globe";
import { detectWebGL, prefersReducedMotion, readLitePreference } from "./webgl";

const GlobeScene = dynamic(() => import("./globe-scene"), { ssr: false });

/**
 * Landing-page Earth. Shows the CSS globe immediately, then loads the WebGL scene once the browser is idle,
 * so the 3D bundle never blocks the first paint.
 */
export function HeroGlobe({ pins, label }: { pins: { id: string; lat: number; lng: number; highlight?: boolean }[]; label: string }) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const boxRef = useRef<HTMLDivElement>(null);

  // Stop rendering frames while the globe is scrolled out of view, so the page stays responsive.
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const start = () => {
      if (detectWebGL() && readLitePreference() !== true) setEnabled(true);
      setReduced(prefersReducedMotion());
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(start, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(start, 400);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div ref={boxRef} className="relative h-full w-full" role="img" aria-label={label}>
      <div className={`absolute inset-0 grid place-items-center transition-opacity duration-1000 ${ready ? "opacity-0" : "opacity-100"}`}>
        <StaticGlobe className="w-[min(78vw,560px)]" spinning={!reduced} />
      </div>
      {enabled && (
        <div className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
          <GlobeScene pins={pins} interactive={false} autoRotate reducedMotion={reduced} paused={!visible} onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}
