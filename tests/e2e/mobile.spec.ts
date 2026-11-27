import { expect, test } from "@playwright/test";

test("mobile navigation opens and has no horizontal scroll", async ({ page }) => {
  await page.goto("/en");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator("#mobile-nav").getByRole("link", { name: "Experiences" }).click();
  await expect(page).toHaveURL(/\/en\/experiences$/);
});

test("the journey works on a phone", async ({ page }) => {
  await page.goto("/en/journey");
  await expect(page.getByRole("radio", { name: "Explore" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
