"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Copy, Eye, Plus, Save, Trash2, TriangleAlert, X } from "lucide-react";
import type { AuditEntry, Experience, ExperienceType, Location, Media, Skill } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { experienceInputSchema, type ExperienceFormValues, type ExperienceInput } from "@/lib/validation/entities";
import { slugify } from "@/lib/validation/common";
import { validateCustomData } from "@/lib/custom-fields/values";
import { availableActions, experienceReadiness, type WorkflowAction } from "@/lib/publishing";
import { deleteExperience, duplicateExperience, experienceWorkflow, saveExperience } from "@/features/admin/actions/experiences";
import { Button } from "@/components/ui/button";
import { Field, LocalizedField, Section, Select, Toggle } from "./fields";
import { CustomFieldInput } from "./custom-field-input";
import { MediaPicker } from "./media-picker";
import { StatusBadge } from "./status-badge";
import { ConfirmButton } from "./confirm-button";
import { useFeedback } from "./feedback";
import { LocationDialog } from "./location-manager";
import { SkillDialog } from "./skill-manager";
import { QuickUpload } from "./quick-upload";
import { QuickAchievementDialog, type LinkedAchievement } from "./quick-achievement";

const L = () => ({ en: "", ar: "" });

function toFormValues(e: Experience | null): ExperienceFormValues {
  return {
    slug: e?.slug ?? "",
    typeId: e?.typeId ?? "",
    locationId: e?.locationId ?? "",
    title: e?.title ?? L(),
    summary: e?.summary ?? L(),
    description: e?.description ?? L(),
    role: e?.role ?? L(),
    organization: e?.organization ?? L(),
    contributions: e?.contributions ?? L(),
    startDate: e?.startDate ?? "",
    endDate: e?.endDate ?? "",
    isCurrent: e?.isCurrent ?? false,
    customData: (e?.customData as Record<string, unknown>) ?? {},
    externalLinks: e?.externalLinks ?? [],
    showOnMap: e?.showOnMap ?? true,
    featured: e?.featured ?? false,
    sortOrder: e?.sortOrder ?? 0,
    coverMediaId: e?.coverMediaId ?? "",
    seoTitle: e?.seoTitle ?? L(),
    seoDescription: e?.seoDescription ?? L(),
    skillIds: e?.skillIds ?? [],
    mediaIds: e?.mediaIds ?? [],
    relatedIds: e?.relatedIds ?? [],
  };
}

const SECTIONS = ["basic", "content", "type", "location", "dates", "role", "custom", "skills", "achievements", "media", "related", "seo"] as const;

export function ExperienceForm({
  experience,
  types,
  locations: initialLocations,
  skills: initialSkills,
  media: initialMedia,
  achievements: initialAchievements = [],
  geocoding = false,
  others,
  history,
}: {
  experience: Experience | null;
  types: ExperienceType[];
  locations: Location[];
  skills: Skill[];
  media: Media[];
  achievements?: LinkedAchievement[];
  geocoding?: boolean;
  others: Pick<Experience, "id" | "slug" | "title">[];
  history: AuditEntry[];
}) {
  // Lists the editor can add to in place (new location, skill, upload, achievement) without leaving the form.
  const [locations, setLocations] = useState(initialLocations);
  const [skills, setSkills] = useState(initialSkills);
  const [media, setMedia] = useState(initialMedia);
  const [achievements, setAchievements] = useState(initialAchievements);
  const [quick, setQuick] = useState<"location" | "skill" | "achievement" | null>(null);
  const t = useTranslations("admin.experiences");
  const tc = useTranslations("admin.common");
  const tp = useTranslations("publishing");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, startTransition] = useTransition();
  const [problems, setProblems] = useState<{ code: string; field?: string }[]>([]);
  const draftKey = `badryah:experience-draft:${experience?.id ?? "new"}`;
  const [localDraft, setLocalDraft] = useState<ExperienceFormValues | null>(null);

  // Client-side validation mirrors the server: base schema + the selected type's custom fields (draft rules).
  const resolver: Resolver<ExperienceFormValues, unknown, ExperienceInput> = async (values, ctx, opts) => {
    const base = await zodResolver(experienceInputSchema)(values, ctx, opts);
    const type = types.find((ty) => ty.id === values.typeId);
    if (!type) return base;
    const custom = validateCustomData(type.fields, values.customData, "draft");
    if (custom.ok) return base;
    const errors = { ...base.errors } as Record<string, unknown>;
    const cd: Record<string, unknown> = {};
    for (const [k, message] of Object.entries(custom.errors)) {
      const [key, sub] = k.split(".");
      cd[key] = sub ? { ...(cd[key] as object), [sub]: { type: "custom", message } } : { type: "custom", message };
    }
    errors.customData = cd;
    return { values: {}, errors } as unknown as typeof base;
  };

  const form = useForm<ExperienceFormValues, unknown, ExperienceInput>({ defaultValues: toFormValues(experience), resolver, mode: "onBlur" });
  const links = useFieldArray({ control: form.control, name: "externalLinks" });
  const values = useWatch({ control: form.control });
  const typeId = useWatch({ control: form.control, name: "typeId" });
  const selectedType = types.find((ty) => ty.id === typeId) ?? null;
  const { isDirty } = form.formState;

  // A <select> can only take a new value once its <option> is rendered, so selections of items created in
  // place are applied after the list update commits.
  const pendingSelect = useRef<{ locationId?: string; coverMediaId?: string }>({});
  useEffect(() => {
    const { locationId, coverMediaId } = pendingSelect.current;
    if (locationId && locations.some((l) => l.id === locationId)) {
      form.setValue("locationId", locationId, { shouldDirty: true, shouldValidate: true });
      delete pendingSelect.current.locationId;
    }
    if (coverMediaId && media.some((m) => m.id === coverMediaId)) {
      form.setValue("coverMediaId", coverMediaId, { shouldDirty: true });
      delete pendingSelect.current.coverMediaId;
    }
  }, [locations, media, form]);

  // Live publication checklist computed from the current (unsaved) values.
  const readiness = useMemo(() => {
    const loc = locations.find((l) => l.id === values.locationId) ?? null;
    return experienceReadiness(
      {
        slug: values.slug ?? "",
        title: { en: values.title?.en ?? "", ar: values.title?.ar ?? "" },
        summary: { en: values.summary?.en ?? "", ar: values.summary?.ar ?? "" },
        description: { en: values.description?.en ?? "", ar: values.description?.ar ?? "" },
        showOnMap: Boolean(values.showOnMap),
        locationId: values.locationId || null,
        customData: (values.customData ?? {}) as Experience["customData"],
        startDate: values.startDate || null,
      },
      selectedType,
      loc,
    );
  }, [values, selectedType, locations]);

  // Local backup of unsaved edits (per browser) + leave-page warning.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { savedAt: string; values: ExperienceFormValues };
      // localStorage only exists in the browser, so it is read after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (!experience || parsed.savedAt > experience.updatedAt) setLocalDraft(parsed.values);
    } catch {
      /* storage unavailable */
    }
  }, [draftKey, experience]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isDirty) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        window.localStorage.setItem(draftKey, JSON.stringify({ savedAt: new Date().toISOString(), values: form.getValues() }));
      } catch {
        /* ignore */
      }
    }, 800);
  }, [values, isDirty, draftKey, form]);
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);
  const clearLocalDraft = () => {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
  };

  const onSave = form.handleSubmit((data) =>
    startTransition(async () => {
      setProblems([]);
      const result = await saveExperience(experience?.id ?? null, data);
      if (!result.ok) {
        for (const [path, message] of Object.entries(result.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        if (result.problems) setProblems(result.problems);
        feedback.error(result.error);
        return;
      }
      clearLocalDraft();
      form.reset(form.getValues());
      if (!experience) {
        feedback.success(t("createdDraft"));
        router.replace(`/admin/experiences/${result.data.id}`);
      } else {
        feedback.success(result.data.status === "published" ? t("publishedNotice") : t("savedAsDraft"));
        router.refresh();
      }
    }),
  );

  const runWorkflow = async (action: WorkflowAction) => {
    if (!experience) return;
    const result = await experienceWorkflow(experience.id, action);
    if (!result.ok) {
      setProblems(result.problems ?? []);
      feedback.error(result.error);
      return;
    }
    setProblems([]);
    feedback.success(tp(`status.${result.data.status}`));
    router.refresh();
  };

  const status = experience?.status ?? "draft";
  const actions = experience ? availableActions(status) : [];

  return (
    <form onSubmit={onSave} noValidate className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {localDraft && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning">
            <span>{tc("localDraftFound")}</span>
            <span className="flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  form.reset(localDraft, { keepDefaultValues: true });
                  setLocalDraft(null);
                }}
              >
                {tc("restoreDraft")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  clearLocalDraft();
                  setLocalDraft(null);
                }}
              >
                {tc("discardDraft")}
              </Button>
            </span>
          </div>
        )}
        {experience?.isSample && (
          <p className="rounded-xl border border-cyan/30 bg-cyan/10 p-4 text-sm text-cyan">
            <strong className="me-2">{tc("sample")}.</strong>
            {tc("sampleHint")}
          </p>
        )}

        <nav aria-label="Sections" className="hidden flex-wrap gap-1.5 md:flex">
          {SECTIONS.map((s) => (
            <a key={s} href={`#sec-${s}`} className="rounded-full border border-line px-3 py-1 text-xs text-mist hover:text-white">
              {t(`sections.${s}`)}
            </a>
          ))}
        </nav>

        <Section id="sec-basic" title={t("sections.basic")}>
          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field form={form} name="slug" label={tc("slug")} help={tc("slugHelp")} required dir="ltr" />
            <Button variant="secondary" size="md" onClick={() => form.setValue("slug", slugify(form.getValues("title.en") ?? ""), { shouldDirty: true, shouldValidate: true })}>
              {tc("generateSlug")}
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field form={form} name="sortOrder" label={t("fields.sortOrder")} help={t("fields.sortOrderHelp")} type="number" />
            <div className="pt-6">
              <Toggle form={form} name="featured" label={t("fields.featured")} />
            </div>
          </div>
        </Section>

        <Section id="sec-content" title={t("sections.content")}>
          <LocalizedField form={form} name="title" label={t("fields.title")} requiredForPublish required />
          <LocalizedField form={form} name="summary" label={t("fields.summary")} help={t("fields.summaryHelp")} multiline rows={3} requiredForPublish />
          <LocalizedField form={form} name="description" label={t("fields.description")} multiline rows={8} requiredForPublish />
        </Section>

        <Section id="sec-type" title={t("sections.type")}>
          <Select form={form} name="typeId" label={t("fields.type")} required>
            <option value="">{t("fields.chooseType")}</option>
            {types.map((ty) => (
              <option key={ty.id} value={ty.id}>
                {pickWithFallback(ty.name, locale)}
                {ty.isActive ? "" : ` (${tc("inactive")})`}
              </option>
            ))}
          </Select>
        </Section>

        <Section id="sec-location" title={t("sections.location")}>
          <Select form={form} name="locationId" label={t("fields.location")}>
            <option value="">{t("fields.noLocation")}</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {pickWithFallback(l.name, locale)}
                {l.latitude == null ? ` — ${tc("missing")}: lat/lng` : ""}
              </option>
            ))}
          </Select>
          <Button variant="secondary" size="sm" onClick={() => setQuick("location")}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("newLocation")}
          </Button>
          <Toggle form={form} name="showOnMap" label={t("fields.showOnMap")} help={t("fields.showOnMapHelp")} />
        </Section>

        <Section id="sec-dates" title={t("sections.dates")}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field form={form} name="startDate" label={t("fields.startDate")} type="date" />
            <Field form={form} name="endDate" label={t("fields.endDate")} type="date" inputProps={{ disabled: Boolean(values.isCurrent) }} />
            <div className="pt-7">
              <Toggle form={form} name="isCurrent" label={t("fields.isCurrent")} />
            </div>
          </div>
        </Section>

        <Section id="sec-role" title={t("sections.role")}>
          <LocalizedField form={form} name="role" label={t("fields.role")} />
          <LocalizedField form={form} name="organization" label={t("fields.organization")} />
          <LocalizedField form={form} name="contributions" label={t("fields.contributions")} help={t("fields.contributionsHelp")} multiline rows={5} />
        </Section>

        <Section id="sec-custom" title={t("sections.custom")} description={selectedType ? pickWithFallback(selectedType.name, locale) : undefined}>
          {!selectedType ? (
            <p className="text-sm text-mist">{t("chooseTypeFirst")}</p>
          ) : selectedType.fields.length === 0 ? (
            <p className="text-sm text-mist">{t("noCustomFields")}</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2" data-testid="custom-fields">
              {selectedType.fields.map((f) => (
                <div key={f.id} className={f.kind === "textarea" || f.localized ? "md:col-span-2" : undefined}>
                  <CustomFieldInput form={form} field={f} media={media} />
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="sec-skills" title={t("sections.skills")}>
          {skills.length === 0 ? (
            <p className="text-sm text-mist">{t("noSkillsYet")}</p>
          ) : (
            <Controller
              control={form.control}
              name="skillIds"
              render={({ field }) => {
                const value = field.value ?? [];
                return (
                  <div role="group" aria-label={t("sections.skills")} className="flex flex-wrap gap-2">
                    {skills.map((s) => {
                      const checked = value.includes(s.id);
                      return (
                        <label key={s.id} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${checked ? "border-violet bg-violet/15 text-white" : "border-line-strong text-silver/75"}`}>
                          <input type="checkbox" className="sr-only" checked={checked} onChange={() => field.onChange(checked ? value.filter((v) => v !== s.id) : [...value, s.id])} />
                          {pickWithFallback(s.name, locale)}
                          {!s.isActive && <span className="ms-1 text-[10px] text-mist">({tc("inactive")})</span>}
                        </label>
                      );
                    })}
                  </div>
                );
              }}
            />
          )}
          <Button variant="secondary" size="sm" onClick={() => setQuick("skill")}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("addSkill")}
          </Button>
        </Section>

        <Section id="sec-achievements" title={t("sections.achievements")}>
          {!experience ? (
            <p className="text-sm text-mist">{t("achievementsSaveFirst")}</p>
          ) : (
            <>
              {achievements.length === 0 ? (
                <p className="text-sm text-mist">{t("noAchievements")}</p>
              ) : (
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {achievements.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <NextLink href={`/admin/achievements/${a.id}`} className="min-w-0 truncate text-white hover:underline">
                        {pickWithFallback(a.title, locale) || a.slug}
                      </NextLink>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
              <Button variant="secondary" size="sm" onClick={() => setQuick("achievement")}>
                <Plus className="h-4 w-4" aria-hidden />
                {t("addAchievement")}
              </Button>
            </>
          )}
        </Section>

        <Section id="sec-media" title={t("sections.media")}>
          <Select form={form} name="coverMediaId" label={t("fields.cover")}>
            <option value="">{t("fields.noCover")}</option>
            {media
              .filter((m) => m.kind === "image")
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {pickWithFallback(m.title, locale) || m.path.split("/").pop()}
                </option>
              ))}
          </Select>
          <div>
            <p className="admin-label">{t("fields.gallery")}</p>
            <Controller control={form.control} name="mediaIds" render={({ field }) => <MediaPicker media={media} value={field.value ?? []} onChange={field.onChange} label={t("fields.gallery")} />} />
          </div>
          <div className="space-y-1">
            <QuickUpload
              label={t("uploadHere")}
              onUploaded={(m) => {
                setMedia((list) => [m, ...list]);
                form.setValue("mediaIds", [...(form.getValues("mediaIds") ?? []), m.id], { shouldDirty: true });
                if (m.kind === "image" && !form.getValues("coverMediaId") && !pendingSelect.current.coverMediaId) {
                  pendingSelect.current.coverMediaId = m.id;
                }
              }}
            />
            <p className="admin-help">{t("uploadHereHelp")}</p>
          </div>
        </Section>

        <Section id="sec-related" title={t("sections.related")}>
          <div>
            <p className="admin-label">{t("fields.relatedExperiences")}</p>
            <Controller
              control={form.control}
              name="relatedIds"
              render={({ field }) => {
                const value = field.value ?? [];
                const candidates = others.filter((o) => o.id !== experience?.id);
                if (!candidates.length) return <p className="text-sm text-mist">{tc("empty")}</p>;
                return (
                  <div className="flex flex-wrap gap-2">
                    {candidates.map((o) => {
                      const checked = value.includes(o.id);
                      return (
                        <label key={o.id} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${checked ? "border-cyan bg-cyan/10 text-white" : "border-line-strong text-silver/75"}`}>
                          <input type="checkbox" className="sr-only" checked={checked} onChange={() => field.onChange(checked ? value.filter((v) => v !== o.id) : [...value, o.id])} />
                          {pickWithFallback(o.title, locale) || o.slug}
                        </label>
                      );
                    })}
                  </div>
                );
              }}
            />
          </div>
          <div className="space-y-3">
            <p className="admin-label">{t("fields.links")}</p>
            {links.fields.map((l, i) => (
              <div key={l.id} className="grid gap-2 rounded-lg border border-line p-3 md:grid-cols-[1fr_1fr_1fr_auto]">
                <Field form={form} name={`externalLinks.${i}.label.en`} label={`${t("fields.linkLabel")} (EN)`} />
                <Field form={form} name={`externalLinks.${i}.label.ar`} label={`${t("fields.linkLabel")} (AR)`} dir="rtl" />
                <Field form={form} name={`externalLinks.${i}.url`} label={t("fields.linkUrl")} type="url" dir="ltr" />
                <Button variant="ghost" size="icon" className="self-end" onClick={() => links.remove(i)} aria-label={tc("remove")}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => links.append({ label: L(), url: "" })}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("fields.addLink")}
            </Button>
          </div>
        </Section>

        <Section id="sec-seo" title={t("sections.seo")} description={t("fields.seoHelp")}>
          <LocalizedField form={form} name="seoTitle" label={t("fields.seoTitle")} />
          <LocalizedField form={form} name="seoDescription" label={t("fields.seoDescription")} multiline rows={2} />
        </Section>

        {experience && (
          <Section id="sec-history" title={t("sections.history")}>
            {history.length === 0 ? (
              <p className="text-sm text-mist">{t("noHistory")}</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-3 py-2">
                    <span>
                      <span className="text-white">{h.action}</span> <span className="text-mist">{h.summary}</span>
                    </span>
                    <time className="text-xs text-mist" dateTime={h.createdAt}>
                      {new Date(h.createdAt).toLocaleString(locale === "ar" ? "ar-SA-u-nu-latn" : "en-GB")}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
      </div>

      {/* Publishing sidebar */}
      <aside className="space-y-4 xl:sticky xl:top-6 xl:h-fit">
        <div className="admin-card space-y-4 p-5">
          <h2 className="text-sm font-semibold text-white">{t("sections.publishing")}</h2>
          <div className="flex items-center justify-between text-sm">
            <span className="text-mist">{t("currentStatus")}</span>
            <StatusBadge status={status} />
          </div>
          {experience?.publishedAt && status === "published" && (
            <p className="text-xs text-mist">{t("publishedAt", { date: new Date(experience.publishedAt).toLocaleDateString(locale === "ar" ? "ar-SA-u-nu-latn" : "en-GB") })}</p>
          )}
          <Button type="submit" className="w-full" disabled={pending} data-testid="save-experience">
            <Save className="h-4 w-4" aria-hidden />
            {pending ? tc("saving") : status === "published" ? tc("updatePublished") : tc("saveDraft")}
          </Button>
          {isDirty && <p className="text-xs text-warning">{tc("unsaved")}</p>}

          {experience && (
            <div className="space-y-2 border-t border-line pt-4">
              {isDirty && <p className="text-xs text-mist">{t("saveFirst")}</p>}
              {actions.map((a) => (
                <ConfirmButton
                  key={a}
                  variant={a === "publish" ? "primary" : a === "archive" ? "danger" : "secondary"}
                  size="md"
                  className="w-full"
                  disabled={isDirty || pending}
                  message={tp(`confirm.${a}`)}
                  confirmLabel={tp(`actions.${a}`)}
                  onConfirm={() => runWorkflow(a)}
                >
                  {tp(`actions.${a}`)}
                </ConfirmButton>
              ))}
              <NextLink href={`/admin/experiences/${experience.id}/preview?locale=${locale}`} target="_blank" className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line-strong text-sm text-silver hover:border-violet/60">
                <Eye className="h-4 w-4" aria-hidden />
                {tc("preview")}
              </NextLink>
            </div>
          )}
        </div>

        <div className="admin-card space-y-3 p-5" aria-live="polite">
          <h2 className="text-sm font-semibold text-white">{t("readiness")}</h2>
          {readiness.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-success">
              <CircleCheck className="h-4 w-4" aria-hidden />
              {t("ready")}
            </p>
          ) : (
            <ul className="space-y-2 text-sm" data-testid="readiness">
              {[...new Map([...readiness, ...problems].map((p) => [`${p.code}:${p.field ?? ""}`, p])).values()].map((p) => (
                <li key={`${p.code}:${p.field}`} className="flex gap-2 text-warning">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>
                    {tp(`problems.${p.code}`)}
                    {p.code === "customField" && p.field ? <span className="ms-1 text-mist">({p.field.replace("customData.", "")})</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {experience && (
          <div className="admin-card flex flex-wrap gap-2 p-5">
            <Button
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await duplicateExperience(experience.id);
                  if (!r.ok) return feedback.error(r.error);
                  feedback.success(t("duplicated"));
                  router.push(`/admin/experiences/${r.data.id}`);
                })
              }
            >
              <Copy className="h-4 w-4" aria-hidden />
              {tc("duplicate")}
            </Button>
            <ConfirmButton
              variant="danger"
              message={tc("confirmDelete")}
              confirmLabel={tc("delete")}
              onConfirm={async () => {
                const r = await deleteExperience(experience.id);
                if (!r.ok) return feedback.error(r.error);
                clearLocalDraft();
                feedback.success(t("deleted"));
                router.push("/admin/experiences");
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {tc("delete")}
            </ConfirmButton>
          </div>
        )}
      </aside>

      {quick === "location" && (
        <LocationDialog
          location={null}
          geocoding={geocoding}
          onClose={() => setQuick(null)}
          onSaved={(loc) => {
            pendingSelect.current.locationId = loc.id;
            setLocations((list) => [...list, loc]);
            setQuick(null);
            feedback.success(tc("saved"));
          }}
        />
      )}
      {quick === "skill" && (
        <SkillDialog
          skill={null}
          categories={[...new Set(skills.map((s) => s.category))].sort()}
          onClose={() => setQuick(null)}
          onSaved={(skill) => {
            setSkills((list) => [...list, skill]);
            form.setValue("skillIds", [...(form.getValues("skillIds") ?? []), skill.id], { shouldDirty: true });
            setQuick(null);
            feedback.success(tc("saved"));
          }}
        />
      )}
      {quick === "achievement" && experience && (
        <QuickAchievementDialog
          experienceId={experience.id}
          onClose={() => setQuick(null)}
          onSaved={(a) => {
            setAchievements((list) => [...list, a]);
            setQuick(null);
            feedback.success(tc("saved"));
          }}
        />
      )}
    </form>
  );
}
