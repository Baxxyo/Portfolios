import { cn } from "@/lib/cn";

/** CSS-only Earth used before WebGL loads, in Lite mode, and when WebGL is unavailable. */
export function StaticGlobe({ className, spinning = true }: { className?: string; spinning?: boolean }) {
  return (
    <div className={cn("relative aspect-square", className)} aria-hidden>
      <div className="absolute inset-[-12%] rounded-full bg-[radial-gradient(circle,rgb(41_217_232/0.18),rgb(118_87_232/0.12)_45%,transparent_70%)] blur-2xl" />
      <div
        className={cn("absolute inset-0 overflow-hidden rounded-full", spinning && "motion-safe:animate-[spin-earth_90s_linear_infinite]")}
        style={{
          backgroundImage: "url(/textures/earth-day.webp)",
          backgroundSize: "200% 100%",
          backgroundPosition: "62% 50%",
          boxShadow: "inset -40px -20px 80px rgba(8,11,22,0.95), inset 12px 8px 40px rgba(41,217,232,0.18), 0 0 60px rgba(118,87,232,0.25)",
          filter: "saturate(0.75) brightness(0.8)",
        }}
      />
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_30%,transparent_40%,rgba(8,11,22,0.85)_75%)]" />
      <div className="absolute inset-0 rounded-full border border-cyan/20" />
    </div>
  );
}
