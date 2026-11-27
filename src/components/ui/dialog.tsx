"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal: role="dialog", aria-modal, focus trap, Escape to close, focus restored on close.
 * `variant="sheet"` renders a bottom sheet on small screens and a side panel on large screens.
 */
export function Dialog({
  open,
  onClose,
  labelledBy,
  children,
  variant = "center",
  wide = false,
  className,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  variant?: "center" | "sheet";
  /** Wider centered dialog (forms). */
  wide?: boolean;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = panel.current;
    const first = node?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? node)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === "Tab" && node) {
        const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className={cn("fixed inset-0 z-[80] flex", variant === "sheet" ? "items-end lg:items-stretch lg:justify-end" : "items-center justify-center p-4")}>
      <div className="absolute inset-0 bg-midnight/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cn(
          "relative z-10 outline-none",
          variant === "sheet"
            ? "panel max-h-[85dvh] w-full overflow-y-auto rounded-b-none border-b-0 lg:max-h-none lg:h-full lg:w-[440px] lg:rounded-none lg:border-y-0 lg:border-e-0 animate-fade-up"
            : cn("max-h-[92dvh] w-full overflow-y-auto rounded-2xl border border-line-strong bg-abyss p-6 shadow-2xl", wide ? "max-w-3xl" : "max-w-lg"),
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
