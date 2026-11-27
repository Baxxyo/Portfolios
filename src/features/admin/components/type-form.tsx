"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from "lucide-react";
import { FIELD_KINDS, VISUAL_STYLES, type ExperienceType, type ExperienceTypeField } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { experienceTypeInputSchema, type ExperienceTypeFormValues, type ExperienceTypeInput } from "@/lib/validation/entities";
import { slugify } from "@/lib/validation/common";
import { deleteExperienceType, saveExperienceType } from "@/features/admin/actions/types";
import { Button } from "@/components/ui/button";
import { ICON_NAMES } from "@/components/ui/icon";
import { Field, FieldError, LocalizedField, Section, Select, Toggle } from "./fields";
import { ConfirmButton } from "./confirm-button";
import { useFeedback } from "./feedback";
import { CustomFieldInput } from "./custom-field-input";

const L = () => ({ en: "", ar: "" });
const newField = (i: number): ExperienceTypeFormValues["fields"] extends (infer F)[] | undefined ? F : never => ({
  key: `field_${i + 1}`,
  label: L(),
  help: L(),
  kind: "text",
  required: false,
  localized: false,
  options: [],
  validation: { min: null, max: null, pattern: "" },
  sortOrder: i,
  showPublicly: true,
});

export function TypeForm({ type, usage }: { type: ExperienceType | null; usage: number }) {
  const t = useTranslations("admin.types");
  const tc = useTranslations("admin.common");
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, start] = useTransition();
  const form = useForm<ExperienceTypeFormValues, unknown, ExperienceTypeInput>({
    resolver: zodResolver(experienceTypeInputSchema),
    defaultValues: {
      slug: type?.slug ?? "",
      name: type?.name ?? L(),
      description: type?.description ?? L(),
      icon: type?.icon ?? "",
      color: type?.color ?? "",
      visualStyle: type?.visualStyle ?? "generic",
      isActive: type?.isActive ?? true,
      sortOrder: type?.sortOrder ?? 0,
      fields: (type?.fields ?? []).map((f) => ({ ...f, validation: { min: f.validation.min ?? null, max: f.validation.max ?? null, pattern: f.validation.pattern ?? "" } })),
    },
  });
  const fields = useFieldArray({ control: form.control, name: "fields" });

  const onSubmit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveExperienceType(type?.id ?? null, data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      feedback.success(tc("saved"));
      form.reset(form.getValues());
      if (!type) router.replace(`/admin/experience-types/${r.data.id}`);
      else router.refresh();
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Section title={t("edit")}>
        <LocalizedField form={form} name="name" label={tc("name")} required />
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field form={form} name="slug" label={tc("slug")} required dir="ltr" />
          <Button variant="secondary" onClick={() => form.setValue("slug", slugify(form.getValues("name.en")), { shouldDirty: true, shouldValidate: true })}>
            {tc("generateSlug")}
          </Button>
        </div>
        <LocalizedField form={form} name="description" label={tc("description")} multiline rows={2} />
        <div className="grid gap-4 sm:grid-cols-4">
          <Select form={form} name="visualStyle" label={t("visualStyle")}>
            {VISUAL_STYLES.map((v) => (
              <option key={v} value={v}>
                {t(`visualStyles.${v}`)}
              </option>
            ))}
          </Select>
          <Select form={form} name="icon" label={tc("icon")}>
            <option value="">—</option>
            {ICON_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
          <Field form={form} name="color" label={tc("color")} placeholder="#7657E8" dir="ltr" />
          <Field form={form} name="sortOrder" label={tc("sortOrder")} type="number" />
        </div>
        <Toggle form={form} name="isActive" label={tc("active")} />
      </Section>

      <Section title={t("fields")} description={t("noFields")}>
        <ol className="space-y-4">
          {fields.fields.map((f, i) => (
            <li key={f.id} className="rounded-xl border border-line bg-midnight/40 p-4" data-testid="field-row">
              <FieldEditor form={form} index={i} />
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => fields.move(i, i - 1)} aria-label={tc("moveUp")}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" disabled={i === fields.fields.length - 1} onClick={() => fields.move(i, i + 1)} aria-label={tc("moveDown")}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="danger" onClick={() => fields.remove(i)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {tc("remove")}
                </Button>
              </div>
            </li>
          ))}
        </ol>
        <Button variant="secondary" onClick={() => fields.append(newField(fields.fields.length))}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("addField")}
        </Button>
      </Section>

      <FormPreview form={form} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" disabled={pending} data-testid="save-type">
          <Save className="h-4 w-4" aria-hidden />
          {pending ? tc("saving") : tc("save")}
        </Button>
        {type && (
          <ConfirmButton
            variant="danger"
            disabled={usage > 0}
            message={tc("confirmDelete")}
            confirmLabel={tc("delete")}
            onConfirm={async () => {
              const r = await deleteExperienceType(type.id);
              if (!r.ok) return feedback.error(r.error);
              router.push("/admin/experience-types");
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {tc("delete")} {usage > 0 ? `(${t("inUse", { count: usage })})` : ""}
          </ConfirmButton>
        )}
      </div>
    </form>
  );
}

function FieldEditor({ form, index }: { form: UseFormReturn<ExperienceTypeFormValues, unknown, ExperienceTypeInput>; index: number }) {
  const t = useTranslations("admin.types");
  const tc = useTranslations("admin.common");
  const kind = useWatch({ control: form.control, name: `fields.${index}.kind` });
  const options = useFieldArray({ control: form.control, name: `fields.${index}.options` });
  const hasOptions = kind === "select" || kind === "multiselect";
  const optError = form.formState.errors.fields?.[index]?.options?.message ?? form.formState.errors.fields?.[index]?.options?.root?.message;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field form={form} name={`fields.${index}.key`} label={t("fieldKey")} help={t("fieldKeyHelp")} dir="ltr" required />
        <Select form={form} name={`fields.${index}.kind`} label={t("fieldKind")}>
          {FIELD_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`kinds.${k}`)}
            </option>
          ))}
        </Select>
        <div className="space-y-2 pt-6">
          <Toggle form={form} name={`fields.${index}.required`} label={t("fieldRequired")} />
          {(kind === "text" || kind === "textarea") && <Toggle form={form} name={`fields.${index}.localized`} label={t("fieldLocalized")} />}
          <Toggle form={form} name={`fields.${index}.showPublicly`} label={t("fieldPublic")} />
        </div>
      </div>
      <LocalizedField form={form} name={`fields.${index}.label`} label={t("fieldLabel")} required />
      <LocalizedField form={form} name={`fields.${index}.help`} label={t("fieldHelpText")} />
      {hasOptions && (
        <fieldset className="space-y-2">
          <legend className="admin-label">{t("options")}</legend>
          {options.fields.map((o, j) => (
            <div key={o.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Field form={form} name={`fields.${index}.options.${j}.value`} label={t("optionValue")} dir="ltr" />
              <Field form={form} name={`fields.${index}.options.${j}.label.en`} label="EN" />
              <Field form={form} name={`fields.${index}.options.${j}.label.ar`} label="AR" dir="rtl" />
              <Button variant="ghost" size="icon" className="self-end" onClick={() => options.remove(j)} aria-label={tc("remove")}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <FieldError message={optError} />
          <Button size="sm" variant="secondary" onClick={() => options.append({ value: `option_${options.fields.length + 1}`, label: L() })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("addOption")}
          </Button>
        </fieldset>
      )}
      {(kind === "text" || kind === "textarea" || kind === "number") && (
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="admin-label sm:col-span-3">{t("validation")}</legend>
          <Field form={form} name={`fields.${index}.validation.min`} label={t("min")} type="number" />
          <Field form={form} name={`fields.${index}.validation.max`} label={t("max")} type="number" />
          {kind !== "number" && <Field form={form} name={`fields.${index}.validation.pattern`} label={t("pattern")} dir="ltr" />}
        </fieldset>
      )}
    </div>
  );
}

/** Renders the configured fields exactly as the experience form will, so the admin sees the result immediately. */
function FormPreview({ form }: { form: UseFormReturn<ExperienceTypeFormValues, unknown, ExperienceTypeInput> }) {
  const t = useTranslations("admin.types");
  const locale = useLocale() as Locale;
  const fields = useWatch({ control: form.control, name: "fields" }) ?? [];
  const preview = useForm<{ customData: Record<string, unknown> }>({ defaultValues: { customData: {} } });
  if (!fields.length) return null;
  const asDefs: ExperienceTypeField[] = fields.map((f, i) => ({
    id: `preview-${i}`,
    typeId: "preview",
    key: f.key || `field_${i}`,
    label: { en: f.label?.en || f.key || "—", ar: f.label?.ar || f.key || "—" },
    help: { en: f.help?.en ?? "", ar: f.help?.ar ?? "" },
    kind: f.kind ?? "text",
    required: Boolean(f.required),
    localized: Boolean(f.localized),
    options: (f.options ?? []).map((o) => ({ value: o.value ?? "", label: { en: o.label?.en ?? "", ar: o.label?.ar ?? "" } })),
    validation: {},
    sortOrder: i,
    showPublicly: true,
  }));
  return (
    <Section title={t("preview")}>
      <div className="grid gap-5 opacity-90 md:grid-cols-2" lang={locale}>
        {asDefs.map((f) => (
          <CustomFieldInput key={f.id} form={preview} field={f} media={[]} />
        ))}
      </div>
    </Section>
  );
}
