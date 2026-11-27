import type { MetadataRoute } from "next";
import { getPublicBundle } from "@/lib/data/public";
import { getSiteUrl } from "@/lib/env";
import { locales } from "@/i18n/routing";

const STATIC = ["", "/journey", "/experiences", "/projects", "/achievements", "/skills", "/about", "/contact"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const { experiences } = await getPublicBundle();
  const entry = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] => ({
    url: `${base}/en${path}`,
    lastModified: lastModified ? new Date(lastModified) : undefined,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`])) },
  });
  return [
    ...STATIC.flatMap((p) => locales.map((l) => ({ ...entry(p), url: `${base}/${l}${p}` }))),
    ...experiences.flatMap((e) => locales.map((l) => ({ ...entry(`/experiences/${e.slug}`, e.updatedAt), url: `${base}/${l}/experiences/${e.slug}` }))),
  ];
}
