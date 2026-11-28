"use client";

import { useId, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Localized, PublishStatus } from "@/lib/domain/types";
import { achievementInputSchema, type AchievementFormValues, type AchievementInput } from "@/lib/validation/entities";
import { autoSlug } from "@/lib/validation/common";
import { saveAchievement } from "@/features/admin/actions/achievements";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, LocalizedField } from "./fields";
import { useFeedback } from "./feedback";

export type LinkedAchievement = { id: string; slug: string; title: Localized; status: PublishStatus };

const L = () => ({ en: "", ar: "" });

/** Adds an achievement linked to the experience being edited. It is saved as a draft, like everything else. */
export function QuickAchievementDialog({
  experienceId,
  onClose,
  onSaved,
}: {
  experienceId: string;
  onClose: () => void;
  onSaved: (achievement: LinkedAchievement) => void;
}) {
  const t = useTranslations("admin.achievements");
  const tc = useTranslations("admin.common");
  const feedback = useFeedback();
  const titleId = useId();
  const [pending, start] = useTransition();
  const form = useForm<AchievementFormValues, unknown, AchievementInput>({
    resolver: zodResolver(achievementInputSchema),
    defaultValues: { slug: "", title: L(), description: L(), issuer: L(), date: "", experienceId, externalUrl: "", mediaIds: [] },
  });
  const submit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveAchievement(null, data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      onSaved(r.data);
    }),
  );
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.stopPropagation(); // opened from inside the experience editor's form
    if (!form.getValues("slug")) form.setValue("slug", autoSlug(form.getValues("title.en"), "achievement"));
    return submit(e);
  };

  return (
    <Dialog open onClose={onClose} labelledBy={titleId} wide>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <h2 id={titleId} className="text-lg font-semibold text-white">
          {t("new")}
        </h2>
        <LocalizedField form={form} name="title" label={tc("title")} required requiredForPublish />
        <LocalizedField form={form} name="issuer" label={t("issuer")} requiredForPublish />
        <LocalizedField form={form} name="description" label={tc("description")} multiline rows={3} requiredForPublish />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field form={form} name="date" label={t("date")} type="date" />
          <Field form={form} name="externalUrl" label={t("externalUrl")} type="url" dir="ltr" placeholder="https://" />
        </div>
        <p className="admin-help">{t("quickHint")}</p>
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
