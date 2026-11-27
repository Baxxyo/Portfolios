import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { LocationManager } from "@/features/admin/components/location-manager";
import { isGeocodingConfigured } from "@/lib/env";

export const metadata = { title: "Locations" };

export default async function LocationsPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.locations");
  const [locations, experiences] = await Promise.all([repo.listLocations("admin"), repo.listExperiences("admin")]);
  const usage: Record<string, number> = {};
  for (const e of experiences) if (e.locationId) usage[e.locationId] = (usage[e.locationId] ?? 0) + 1;
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <LocationManager locations={locations} usage={usage} geocoding={isGeocodingConfigured()} />
    </>
  );
}
