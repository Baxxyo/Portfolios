import type { ReactNode } from "react";

export function PageShell({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="bg-starfield relative min-h-[70dvh] pt-[calc(var(--header-h)+3rem)]">
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <header className="mb-12 max-w-3xl animate-fade-up">
          {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
          <h1 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">{title}</h1>
          {intro && <p className="mt-4 text-lg leading-relaxed text-silver/75">{intro}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span aria-hidden className="relative grid h-12 w-12 place-items-center">
        <span className="absolute inset-0 rounded-full border border-cyan/30" />
        <span className="h-2 w-2 rounded-full bg-cyan" />
      </span>
      <p className="font-display text-lg text-white">{title}</p>
      {body && <p className="max-w-md text-sm text-mist">{body}</p>}
      {children}
    </div>
  );
}
