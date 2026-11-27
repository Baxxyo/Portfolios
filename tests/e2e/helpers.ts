import { expect, type Page } from "@playwright/test";

export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "e2e-demo-password";

export async function login(page: Page) {
  await page.goto("/admin/login");
  await fillEmailIfShown(page);
  await page.fill("#password", ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin\/?$/);
}

/** Supabase mode asks for an email; local demo mode only asks for the password. */
export async function fillEmailIfShown(page: Page) {
  const email = page.locator("#email");
  if (await email.count()) await email.fill("admin@example.test");
}

/** Fills a bilingual field registered as `${name}.en` / `${name}.ar`. */
export async function fillLocalized(page: Page, name: string, en: string, ar: string) {
  await page.locator(`[name="${name}.en"]`).fill(en);
  await page.locator(`[name="${name}.ar"]`).fill(ar);
}

/** Clicks a confirm button, then the confirm action inside the dialog. */
export async function confirmAction(page: Page, label: string) {
  await page.getByRole("button", { name: label, exact: true }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
}
