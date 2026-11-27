import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { defaultLocale, isLocale, type Locale } from "./routing";

export const ADMIN_LOCALE_COOKIE = "badryah_admin_locale";

export default getRequestConfig(async ({ requestLocale }) => {
  let locale: Locale = defaultLocale;
  const requested = await requestLocale;
  if (isLocale(requested)) {
    locale = requested;
  } else {
    // Routes outside /[locale] (the admin CMS) pick the interface language from a cookie.
    const fromCookie = (await cookies()).get(ADMIN_LOCALE_COOKIE)?.value;
    if (isLocale(fromCookie)) locale = fromCookie;
  }
  const messages = (await import(`../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: "Asia/Riyadh" };
});
