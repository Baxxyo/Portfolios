"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { JOURNEY_THEMES, pickWithFallback, type Experience, type JourneyStop, type Location } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { journeyStopInputSchema, type JourneyStopFormValues, type JourneyStopInput } from "@/lib/validation/entities";
import { deleteJourneyStop, reorderJourneyStops, saveJourneyStop, setJourneyStopActive } from "@/features/admin/actions/journey";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { LocalizedField, Select, Toggle } from "./fields";
import { ConfirmButton } from "./confirm-button";
import { StatusBadge } from "./status-badge";
import { useFeedback } from "./feedback";

type Exp = Pick<Experience, "id" | "slug" | "title" | "status">;

/** Ordered journey stops with drag-and-drop and a keyboard alternative (buttons, or Space + arrows). */
export function JourneyManager({ stops: initial, experiences, locations }: { stops: JourneyStop[]; experiences: Exp[]; locations: Location[] }) {
  const t = useTranslations("admin.journey");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const [stops, setStops] = useState(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [grabbed, setGrabbed] = useState<string | null>(null);
  const [editing, setEditing] = useState<JourneyStop | "new" | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [, start] = useTransition();
  const expMap = new Map(experiences.map((e) => [e.id, e]));

  const persist = (next: JourneyStop[]) => {
    setStops(next);
    start(async () => {
      const r = await reorderJourneyStops(next.map((s) => s.id));
      if (!r.ok) {
        feedback.error(r.error);
        setStops(initial);
        return;
      }
      feedback.success(t("reordered"));
      router.refresh();
    });
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= stops.length || from === to) return;
    const next = [...stops];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setAnnouncement(`${pickWithFallback(item.title, locale)}: ${to + 1} / ${next.length}`);
    persist(next);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-mist" id="reorder-help">
          {t("reorderInstructions")}
        </p>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("new")}
        </Button>
      </div>
      <p className="sr-only" aria-live="assertive">
        {announcement}
      </p>
      {stops.length === 0 ? (
        <p className="admin-card p-8 text-center text-sm text-mist">{t("noStops")}</p>
      ) : (
        <ol className="space-y-2" aria-describedby="reorder-help">
          {stops.map((s, i) => (
            <li
              key={s.id}
              draggable
              onDragStart={(e) => {
                setDragId(s.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const from = stops.findIndex((x) => x.id === dragId);
                if (from >= 0) move(from, i);
                setDragId(null);
              }}
              onDragEnd={() => setDragId(null)}
              className={cn("admin-card flex flex-wrap items-center gap-3 p-4", dragId === s.id && "opacity-50", grabbed === s.id && "ring-2 ring-cyan")}
            >
              <button
                type="button"
                className="cursor-grab rounded p-1 text-mist hover:text-white"
                aria-label={`${tc("dragHandle")}: ${pickWithFallback(s.title, locale)}`}
                aria-pressed={grabbed === s.id}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setGrabbed(grabbed === s.id ? null : s.id);
                  } else if (grabbed === s.id && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                    e.preventDefault();
                    move(i, e.key === "ArrowUp" ? i - 1 : i + 1);
                  } else if (e.key === "Escape") setGrabbed(null);
                }}
              >
                <GripVertical className="h-4 w-4" />
              </button>
              <span className="grid h-7 w-7 place-items-center rounded-full bg-violet/15 text-xs font-semibold text-violet-soft">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-white">{pickWithFallback(s.title, locale)}</p>
                <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-mist">
                  <Badge tone={s.isActive ? "success" : "neutral"}>{s.isActive ? tc("active") : tc("inactive")}</Badge>
                  <Badge tone="violet">{t(`themes.${s.theme}`)}</Badge>
                  {s.experienceIds.map((id) => {
                    const e = expMap.get(id);
                    return e ? (
                      <span key={id} className="inline-flex items-center gap-1">
                        {pickWithFallback(e.title, locale)} <StatusBadge status={e.status} />
                      </span>
                    ) : null;
                  })}
                </p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={tc("moveUp")}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" disabled={i === stops.length - 1} onClick={() => move(i, i + 1)} aria-label={tc("moveDown")}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    start(async () => {
                      const r = await setJourneyStopActive(s.id, !s.isActive);
                      if (!r.ok) return feedback.error(r.error);
                      setStops((list) => list.map((x) => (x.id === s.id ? { ...x, isActive: !x.isActive } : x)));
                      router.refresh();
                    })
                  }
                >
                  {s.isActive ? tc("deactivate") : tc("activate")}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setEditing(s)} aria-label={tc("edit")}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <ConfirmButton
                  variant="danger"
                  message={tc("confirmDelete")}
                  confirmLabel={tc("delete")}
                  ariaLabel={tc("delete")}
                  onConfirm={async () => {
                    const r = await deleteJourneyStop(s.id);
                    if (!r.ok) return feedback.error(r.error);
                    setStops((list) => list.filter((x) => x.id !== s.id));
                    router.refresh();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ol>
      )}
      {editing && (
        <StopDialog
          stop={editing === "new" ? null : editing}
          experiences={experiences}
          locations={locations}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            feedback.success(tc("saved"));
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function StopDialog({ stop, experiences, locations, onClose, onSaved }: { stop: JourneyStop | null; experiences: Exp[]; locations: Location[]; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations("admin.journey");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const feedback = useFeedback();
  const titleId = useId();
  const [pending, start] = useTransition();
  const form = useForm<JourneyStopFormValues, unknown, JourneyStopInput>({
    resolver: zodResolver(journeyStopInputSchema),
    defaultValues: {
      title: stop?.title ?? { en: "", ar: "" },
      description: stop?.description ?? { en: "", ar: "" },
      isActive: stop?.isActive ?? true,
      theme: stop?.theme ?? "violet",
      locationId: stop?.locationId ?? "",
      experienceIds: stop?.experienceIds ?? [],
    },
  });
  const onSubmit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveJourneyStop(stop?.id ?? null, data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      onSaved();
    }),
  );
  return (
    <Dialog open onClose={onClose} labelledBy={titleId} wide>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <h2 id={titleId} className="text-lg font-semibold text-white">
          {stop ? t("edit") : t("new")}
        </h2>
        <LocalizedField form={form} name="title" label={tc("title")} required />
        <LocalizedField form={form} name="description" label={tc("description")} multiline rows={3} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select form={form} name="theme" label={t("theme")}>
            {JOURNEY_THEMES.map((th) => (
              <option key={th} value={th}>
                {t(`themes.${th}`)}
              </option>
            ))}
          </Select>
          <Select form={form} name="locationId" label={t("location")} help={t("locationHelp")}>
            <option value="">{tc("none")}</option>
            {locations
              .filter((l) => l.latitude != null)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {pickWithFallback(l.name, locale)}
                </option>
              ))}
          </Select>
        </div>
        <div>
          <p className="admin-label">{t("experiences")}</p>
          <Controller
            control={form.control}
            name="experienceIds"
            render={({ field }) => {
              const value = field.value ?? [];
              return (
                <div className="flex flex-wrap gap-2">
                  {experiences.map((e) => {
                    const checked = value.includes(e.id);
                    return (
                      <label key={e.id} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${checked ? "border-violet bg-violet/15 text-white" : "border-line-strong text-silver/75"}`}>
                        <input type="checkbox" className="sr-only" checked={checked} onChange={() => field.onChange(checked ? value.filter((v) => v !== e.id) : [...value, e.id])} />
                        {pickWithFallback(e.title, locale) || e.slug}
                      </label>
                    );
                  })}
                </div>
              );
            }}
          />
          <p className="admin-help">{t("experiencesHelp")}</p>
        </div>
        <Toggle form={form} name="isActive" label={tc("active")} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc("saving") : tc("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
