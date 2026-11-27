"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Save, X } from "lucide-react";
import type { Media, SiteSettings } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { settingsInputSchema, type SettingsFormValues, type SettingsInput } from "@/lib/validation/entities";
import { saveSettings } from "@/features/admin/actions/settings";
import { Button } from "@/components/ui/button";
import { Field, LocalizedField, Section, Select } from "./fields";
import { useFeedback } from "./feedback";

export function SettingsForm({ settings, pdfs }: { settings: SiteSettings; pdfs: Media[] }) {
  const t = useTranslations("admin.settings");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, start] = useTransition();
  const form = useForm<SettingsFormValues, unknown, SettingsInput>({
    resolver: zodResolver(settingsInputSchema),
    defaultValues: {
      ownerName: settings.ownerName,
      tagline: settings.tagline,
      headline: settings.headline,
      bio: settings.bio,
      contactIntro: settings.contactIntro,
      contactEmail: settings.contactEmail ?? "",
      socialLinks: settings.socialLinks,
      seoDescription: settings.seoDescription,
      resumeMediaId: settings.resumeMediaId ?? "",
    },
  });
  const social = useFieldArray({ control: form.control, name: "socialLinks" });
  const onSubmit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveSettings(data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      form.reset(form.getValues());
      feedback.success(t("saved"));
      router.refresh();
    }),
  );
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Section title={t("title")}>
        <LocalizedField form={form} name="ownerName" label={t("ownerName")} />
        <LocalizedField form={form} name="tagline" label={t("tagline")} />
        <LocalizedField form={form} name="headline" label={t("headline")} multiline rows={2} />
        <LocalizedField form={form} name="bio" label={t("bio")} multiline rows={8} />
      </Section>
      <Section title={t("contactIntro")}>
        <LocalizedField form={form} name="contactIntro" label={t("contactIntro")} multiline rows={3} />
        <Field form={form} name="contactEmail" label={t("contactEmail")} type="email" dir="ltr" />
        <div className="space-y-3">
          <p className="admin-label">{t("socialLinks")}</p>
          {social.fields.map((s, i) => (
            <div key={s.id} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <Field form={form} name={`socialLinks.${i}.label`} label={tc("name")} />
              <Field form={form} name={`socialLinks.${i}.url`} label="URL" type="url" dir="ltr" />
              <Button variant="ghost" size="icon" className="self-end" onClick={() => social.remove(i)} aria-label={tc("remove")}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={() => social.append({ label: "", url: "" })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("addSocial")}
          </Button>
        </div>
      </Section>
      <Section title="SEO">
        <LocalizedField form={form} name="seoDescription" label={t("seoDescription")} multiline rows={2} />
        <Select form={form} name="resumeMediaId" label={t("resume")}>
          <option value="">{tc("none")}</option>
          {pdfs.map((m) => (
            <option key={m.id} value={m.id}>
              {pickWithFallback(m.title, locale) || m.path.split("/").pop()}
            </option>
          ))}
        </Select>
      </Section>
      <Button type="submit" disabled={pending}>
        <Save className="h-4 w-4" aria-hidden />
        {pending ? tc("saving") : tc("save")}
      </Button>
    </form>
  );
}
