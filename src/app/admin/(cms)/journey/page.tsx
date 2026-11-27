import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { JourneyManager } from "@/features/admin/components/journey-manager";

export const metadata = { title: "Journey" };

export default async function JourneyAdminPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.journey");
  const [stops, experiences, locations] = await Promise.all([repo.listJourneyStops("admin"), repo.listExperiences("admin"), repo.listLocations("admin")]);
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <JourneyManager
        key={stops.map((s) => `${s.id}:${s.sortOrder}:${s.updatedAt}`).join("|")}
        stops={stops}
        experiences={experiences.map((e) => ({ id: e.id, slug: e.slug, title: e.title, status: e.status }))}
        locations={locations}
      />
    </>
  );
}
