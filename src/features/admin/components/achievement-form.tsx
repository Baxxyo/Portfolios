"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save, Trash2 } from "lucide-react";
import type { Achievement, Experience, Media } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { achievementInputSchema, type AchievementFormValues, type AchievementInput } from "@/lib/validation/entities";
import { slugify } from "@/lib/validation/common";
import { achievementReadiness, availableActions, type WorkflowAction } from "@/lib/publishing";
import { achievementWorkflow, deleteAchievement, saveAchievement } from "@/features/admin/actions/achievements";
import { Button } from "@/components/ui/button";
import { Field, LocalizedField, Section, Select } from "./fields";
import { MediaPicker } from "./media-picker";
import { StatusBadge } from "./status-badge";
import { ConfirmButton } from "./confirm-button";
import { useFeedback } from "./feedback";

const L = () => ({ en: "", ar: "" });

export function AchievementForm({ achievement, experiences, media }: { achievement: Achievement | null; experiences: Pick<Experience, "id" | "title" | "slug">[]; media: Media[] }) {
  const t = useTranslations("admin.achievements");
  const tc = useTranslations("admin.common");
  const tp = useTranslations("publishing");
  const te = useTranslations("admin.experiences");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, start] = useTransition();
  const form = useForm<AchievementFormValues, unknown, AchievementInput>({
    resolver: zodResolver(achievementInputSchema),
    defaultValues: {
      slug: achievement?.slug ?? "",
      title: achievement?.title ?? L(),
      description: achievement?.description ?? L(),
      issuer: achievement?.issuer ?? L(),
      date: achievement?.date ?? "",
      experienceId: achievement?.experienceId ?? "",
      externalUrl: achievement?.externalUrl ?? "",
      mediaIds: achievement?.mediaIds ?? [],
    },
  });
  const status = achievement?.status ?? "draft";
  const problems = achievement ? achievementReadiness(achievement) : [];

  const onSubmit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveAchievement(achievement?.id ?? null, data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      feedback.success(te("savedAsDraft"));
      form.reset(form.getValues());
      if (!achievement) router.replace(`/admin/achievements/${r.data.id}`);
      else router.refresh();
    }),
  );
  const run = async (a: WorkflowAction) => {
    if (!achievement) return;
    const r = await achievementWorkflow(achievement.id, a);
    if (!r.ok) return feedback.error(r.error);
    feedback.success(tp(`status.${r.data.status}`));
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 xl:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Section title={te("sections.basic")}>
          <LocalizedField form={form} name="title" label={tc("title")} required requiredForPublish />
          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field form={form} name="slug" label={tc("slug")} required dir="ltr" />
            <Button variant="secondary" onClick={() => form.setValue("slug", slugify(form.getValues("title.en") ?? ""), { shouldValidate: true })}>
              {tc("generateSlug")}
            </Button>
          </div>
          <LocalizedField form={form} name="issuer" label={t("issuer")} requiredForPublish />
          <LocalizedField form={form} name="description" label={tc("description")} multiline rows={4} requiredForPublish />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field form={form} name="date" label={t("date")} type="date" />
            <Field form={form} name="externalUrl" label={t("externalUrl")} type="url" dir="ltr" placeholder="https://" />
          </div>
          <Select form={form} name="experienceId" label={t("experience")}>
            <option value="">{tc("none")}</option>
            {experiences.map((e) => (
              <option key={e.id} value={e.id}>
                {pickWithFallback(e.title, locale) || e.slug}
              </option>
            ))}
          </Select>
        </Section>
        <Section title={t("media")}>
          <Controller control={form.control} name="mediaIds" render={({ field }) => <MediaPicker media={media} value={field.value ?? []} onChange={field.onChange} label={t("media")} />} />
        </Section>
      </div>
      <aside className="space-y-4 xl:sticky xl:top-6 xl:h-fit">
        <div className="admin-card space-y-3 p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-mist">{te("currentStatus")}</span>
            <StatusBadge status={status} />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            <Save className="h-4 w-4" aria-hidden />
            {pending ? tc("saving") : status === "published" ? tc("updatePublished") : tc("saveDraft")}
          </Button>
          {achievement &&
            availableActions(status).map((a) => (
              <ConfirmButton key={a} size="md" className="w-full" variant={a === "publish" ? "primary" : a === "archive" ? "danger" : "secondary"} disabled={form.formState.isDirty} message={tp(`confirm.${a}`)} confirmLabel={tp(`actions.${a}`)} onConfirm={() => run(a)}>
                {tp(`actions.${a}`)}
              </ConfirmButton>
            ))}
          {problems.length > 0 && (
            <ul className="space-y-1 border-t border-line pt-3 text-xs text-warning">
              {problems.map((p) => (
                <li key={p.code}>{tp(`problems.${p.code}`)}</li>
              ))}
            </ul>
          )}
          {achievement && (
            <ConfirmButton
              variant="danger"
              className="w-full"
              size="md"
              message={tc("confirmDelete")}
              confirmLabel={tc("delete")}
              onConfirm={async () => {
                const r = await deleteAchievement(achievement.id);
                if (!r.ok) return feedback.error(r.error);
                router.push("/admin/achievements");
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {tc("delete")}
            </ConfirmButton>
          )}
        </div>
      </aside>
    </form>
  );
}
