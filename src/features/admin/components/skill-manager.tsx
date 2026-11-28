"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Skill } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { skillInputSchema, type SkillFormValues, type SkillInput } from "@/lib/validation/entities";
import { autoSlug, slugify } from "@/lib/validation/common";
import { deleteSkill, saveSkill } from "@/features/admin/actions/skills";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DynamicIcon, ICON_NAMES } from "@/components/ui/icon";
import { Field, LocalizedField, Select, Toggle } from "./fields";
import { ConfirmButton } from "./confirm-button";
import { useFeedback } from "./feedback";

export function SkillManager({ skills, usage }: { skills: Skill[]; usage: Record<string, number> }) {
  const t = useTranslations("admin.skills");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const [editing, setEditing] = useState<Skill | "new" | null>(null);
  const categories = [...new Set(skills.map((s) => s.category))].sort();

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("new")}
        </Button>
      </div>
      {skills.length === 0 ? (
        <p className="admin-card p-8 text-center text-sm text-mist">{tc("empty")}</p>
      ) : (
        <div className="space-y-4">
          {categories.map((cat) => (
            <section key={cat} className="admin-card p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mist">{cat}</h2>
              <ul className="divide-y divide-line">
                {skills
                  .filter((s) => s.category === cat)
                  .map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                      <span className="flex items-center gap-3">
                        <DynamicIcon name={s.icon} className="h-4 w-4 text-cyan" />
                        <span className="text-white">{pickWithFallback(s.name, locale)}</span>
                        <Badge tone={s.isActive ? "success" : "neutral"}>{s.isActive ? tc("active") : tc("inactive")}</Badge>
                        <span className="text-xs text-mist">{usage[s.id] ?? 0}</span>
                      </span>
                      <span className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          {tc("edit")}
                        </Button>
                        <ConfirmButton
                          variant="danger"
                          message={tc("confirmDelete")}
                          confirmLabel={tc("delete")}
                          ariaLabel={`${tc("delete")} ${pickWithFallback(s.name, locale)}`}
                          onConfirm={async () => {
                            const r = await deleteSkill(s.id);
                            if (!r.ok) return feedback.error(r.error);
                            router.refresh();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </ConfirmButton>
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {editing && (
        <SkillDialog
          skill={editing === "new" ? null : editing}
          categories={categories}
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

export function SkillDialog({
  skill,
  categories,
  onClose,
  onSaved,
}: {
  skill: Skill | null;
  categories: string[];
  onClose: () => void;
  onSaved: (saved: Skill) => void;
}) {
  const t = useTranslations("admin.skills");
  const tc = useTranslations("admin.common");
  const feedback = useFeedback();
  const titleId = useId();
  const [pending, start] = useTransition();
  const form = useForm<SkillFormValues, unknown, SkillInput>({
    resolver: zodResolver(skillInputSchema),
    defaultValues: { slug: skill?.slug ?? "", name: skill?.name ?? { en: "", ar: "" }, category: skill?.category ?? "", icon: skill?.icon ?? "", isActive: skill?.isActive ?? true },
  });
  const submit = form.handleSubmit((data) =>
    start(async () => {
      const r = await saveSkill(skill?.id ?? null, data);
      if (!r.ok) {
        for (const [path, message] of Object.entries(r.fieldErrors ?? {})) form.setError(path as never, { type: "server", message });
        return feedback.error(r.error);
      }
      onSaved(r.data);
    }),
  );
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.stopPropagation(); // may be opened from inside the experience editor's form
    if (!form.getValues("slug")) form.setValue("slug", autoSlug(form.getValues("name.en"), "skill"));
    return submit(e);
  };
  return (
    <Dialog open onClose={onClose} labelledBy={titleId} wide>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <h2 id={titleId} className="text-lg font-semibold text-white">
          {skill ? t("edit") : t("new")}
        </h2>
        <LocalizedField form={form} name="name" label={tc("name")} required help={t("duplicateHint")} />
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field form={form} name="slug" label={tc("slug")} help={tc("slugAutoHelp")} dir="ltr" />
          <Button variant="secondary" onClick={() => form.setValue("slug", slugify(form.getValues("name.en") ?? ""), { shouldValidate: true })}>
            {tc("generateSlug")}
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field form={form} name="category" label={tc("category")} help={t("categoryHelp")} required inputProps={{ list: "skill-categories" }} />
          <datalist id="skill-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Select form={form} name="icon" label={tc("icon")}>
            <option value="">—</option>
            {ICON_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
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
