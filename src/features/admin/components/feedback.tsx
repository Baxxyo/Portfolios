"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";

type Toast = { id: number; tone: "success" | "error"; text: string };
const Ctx = createContext<{ notify: (tone: Toast["tone"], text: string) => void } | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback((tone: Toast["tone"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-3), { id, tone, text }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), tone === "error" ? 8000 : 4000);
  }, []);
  return (
    <Ctx.Provider value={{ notify }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 end-4 z-[90] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-xl border bg-abyss px-4 py-3 text-sm shadow-2xl",
              t.tone === "success" ? "border-success/40 text-silver" : "border-danger/50 text-silver",
            )}
          >
            {t.tone === "success" ? <CircleCheck className="mt-0.5 h-4 w-4 text-success" /> : <TriangleAlert className="mt-0.5 h-4 w-4 text-danger" />}
            <span className="flex-1">{t.text}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))}>
              <X className="h-4 w-4 text-mist" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(Ctx);
  const te = useTranslations("errors");
  if (!ctx) throw new Error("useFeedback must be used inside FeedbackProvider");
  return {
    success: (text: string) => ctx.notify("success", text),
    error: (key: string) => ctx.notify("error", te.has(key) ? te(key) : key),
  };
}
