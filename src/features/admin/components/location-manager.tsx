"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import type { Location } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { locationInputSchema, type LocationFormValues, type LocationInput } from "@/lib/validation/entities";
import { autoSlug, slugify } from "@/lib/validation/common";
import { deleteLocation, geocodeLocation, saveLocation, type GeocodeResult } from "@/features/admin/actions/locations";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, LocalizedField } from "./fields";
import { ConfirmButton } from "./confirm-button";
import { LocationPicker } from "./location-picker";
import { useFeedback } from "./feedback";

const L = () => ({ en: "", ar: "" });

export function LocationManager({ locations, usage, geocoding }: { locations: Location[]; usage: Record<string, number>; geocoding: boolean }) {
  const t = useTranslations("admin.locations");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const [editing, setEditing] = useState<Location | "new" | null>(null);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("new")}
        </Button>
      </div>
      {locations.length === 0 ? (
        <p className="admin-card p-8 text-center text-sm text-mist">{tc("empty")}</p>
      ) : (
        <ul className="admin-card divide-y divide-line">
          {locations.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden />
                <div className="min-w-0">
                  <p className="font-medium text-white">{pickWithFallback(l.name, locale)}</p>
                  <p className="mt-0.5 flex flex-wrap gap-2 text-xs text-mist">
                    {[pickWithFallback(l.city, locale), pickWithFallback(l.country, locale)].filter(Boolean).join(", ")}
                    {l.latitude != null ? (
                      <span dir="ltr">
                        {l.latitude.toFixed(4)}, {l.longitude!.toFixed(4)}
                      </span>
                    ) : (
                      <Badge tone="warning">{t("noCoordinates")}</Badge>
                    )}
                    <span>· {t("usedBy", { count: usage[l.id] ?? 0 })}</span>
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditing(l)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  {tc("edit")}
                </Button>
                <ConfirmButton
                  variant="danger"
                  message={tc("confirmDelete")}
                  confirmLabel={tc("delete")}
                  ariaLabel={`${tc("delete")} ${pickWithFallback(l.name, locale)}`}
                  onConfirm={async () => {
                    const r = await deleteLocation(l.id);
                    if (!r.ok) return feedback.error(r.error);
                    router.refresh();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <LocationDialog
          location={editing === "new" ? null : editing}
          geocoding={geocoding}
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

export function LocationDialog({
  location,
  geocoding,
  onClose,
  onSaved,
}: {
  location: Location | null;
  geocoding: boolean;
  onClose: () => void;
  onSaved: (saved: Location) => void;
}) {
  const t = useTranslations("admin.locations");
  const tc = useTranslations("admin.common");
  const feedback = useFeedback();
  const titleId = useId();
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const form = useForm<LocationFormValues, unknown, LocationInput>({
    resolver: zodResolver(locationInputSchema),
    defaultValues: {
      slug: location?.slug ?? "",
      name: location?.name ?? L(),
      city: location?.city ?? L(),
      country: location?.country ?? L(),
      description: location?.description ?? L(),
      latitude: location?.latitude ?? null,
      longitude: location?.longitude ?? null,
    },
  });
  const lat = useWatch({ control: form.control, name: "latitude" });
  const lng = useWatch({ control: form.control, name: "longitude" });
  const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
  const setCoords = (la: number | null, ln: number | null) => {
    form.setValue("latitude", la, { shouldDirty: true, shouldValidate: true });
    form.setValue("longitude", ln, { shouldDirty: true, shouldValidate: true });
  };

  const submit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveLocation(location?.id ?? null, data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      onSaved(r.data);
    }),
  );
  // The dialog can open inside another form (the experience editor): keep its submit from reaching that form,
  // and fill the URL slug from the name when it was left empty.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.stopPropagation();
    if (!form.getValues("slug")) form.setValue("slug", autoSlug(form.getValues("name.en"), "place"));
    return submit(e);
  };

  return (
    <Dialog open onClose={onClose} labelledBy={titleId} wide>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <h2 id={titleId} className="text-lg font-semibold text-white">
          {location ? t("edit") : t("new")}
        </h2>
        <LocalizedField form={form} name="name" label={t("name")} required />
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field form={form} name="slug" label={tc("slug")} help={tc("slugAutoHelp")} dir="ltr" />
          <Button variant="secondary" onClick={() => form.setValue("slug", slugify(form.getValues("name.en") ?? ""), { shouldValidate: true })}>
            {tc("generateSlug")}
          </Button>
        </div>
        <LocalizedField form={form} name="city" label={t("city")} />
        <LocalizedField form={form} name="country" label={t("country")} />
        <LocalizedField form={form} name="description" label={t("description")} multiline rows={2} />

        <fieldset className="space-y-3 rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-medium text-white">{t("coordinates")}</legend>
          <div>
            <p className="admin-label">{t("geocodeTitle")}</p>
            {geocoding ? (
              <div className="flex gap-2">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("geocodePlaceholder")} className="admin-input" aria-label={t("geocodeTitle")} />
                <Button
                  variant="secondary"
                  disabled={query.trim().length < 2 || pending}
                  onClick={() =>
                    start(async () => {
                      const r = await geocodeLocation(query);
                      setResults(r.ok ? r.data : []);
                    })
                  }
                >
                  <Search className="h-4 w-4" aria-hidden />
                  {t("geocodeButton")}
                </Button>
              </div>
            ) : (
              <p className="admin-help">{t("geocodeNotConfigured")}</p>
            )}
            {results && (
              <ul className="mt-2 space-y-1 text-sm">
                {results.length === 0 && <li className="text-mist">{t("geocodeNoResults")}</li>}
                {results.map((r, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                    <span className="min-w-0 truncate">{r.label}</span>
                    <Button size="sm" variant="secondary" onClick={() => setCoords(Math.round(r.latitude * 1e6) / 1e6, Math.round(r.longitude * 1e6) / 1e6)}>
                      {t("useResult")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field form={form} name="latitude" label={t("latitude")} type="number" dir="ltr" inputProps={{ step: "any", min: -90, max: 90 }} />
            <Field form={form} name="longitude" label={t("longitude")} type="number" dir="ltr" inputProps={{ step: "any", min: -180, max: 180 }} />
            <Button variant="ghost" onClick={() => setCoords(null, null)}>
              {t("clearCoordinates")}
            </Button>
          </div>
          <LocationPicker lat={num(lat)} lng={num(lng)} onPick={(la, ln) => setCoords(la, ln)} />
        </fieldset>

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
