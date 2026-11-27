import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "./i18n/routing";

const intl = createIntlMiddleware(routing);

/**
 * - Public routes: locale negotiation and /en, /ar prefixes (next-intl).
 * - /admin routes: refreshes the Supabase session cookie and performs an optimistic redirect to the login page.
 *   This is only a UX shortcut: every admin page, server action and route handler re-checks authorization.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return adminProxy(request);
  return intl(request);
}

async function adminProxy(request: NextRequest) {
  const isLogin = request.nextUrl.pathname === "/admin/login";
  let response = NextResponse.next({ request });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let hasSession = false;

  if (url && anonKey) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          response.headers.set("X-Robots-Tag", "noindex, nofollow");
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    hasSession = Boolean(data?.claims?.sub);
  } else {
    hasSession = request.cookies.has("badryah_demo_admin");
  }

  if (!hasSession && !isLogin) {
    const login = new URL("/admin/login", request.url);
    const redirect = NextResponse.redirect(login);
    redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|textures|.*\\..*).*)"],
};
