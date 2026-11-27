import { expect, test } from "@playwright/test";

test("English home renders left-to-right with navigation", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore My World" })).toBeVisible();
});

test("Arabic pages render right-to-left", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.goto("/ar/experiences");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("language switcher keeps the current page", async ({ page }) => {
  await page.goto("/en/skills");
  await page.getByRole("link", { name: "Switch to Arabic" }).click();
  await expect(page).toHaveURL(/\/ar\/skills$/);
});

test("the root redirects to a locale and unknown pages 404", async ({ request }) => {
  const root = await request.get("/", { maxRedirects: 0 });
  expect([307, 308]).toContain(root.status());
  expect((await request.get("/en/does-not-exist")).status()).toBe(404);
});

test("SEO endpoints are available", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const html = await (await request.get("/en/about")).text();
  expect(html).toContain('rel="canonical"');
  expect(html).toMatch(/hreflang="ar"/i);
});

test("falls back to the 2D map when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
    const original = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (String(args[0]).startsWith("webgl")) return null;
      return original.apply(this, args);
    };
  });
  await page.goto("/en/journey");
  await expect(page.getByText("Your device can't display the 3D globe")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
});
