import { expect, test } from "@playwright/test";
import { confirmAction, fillEmailIfShown, fillLocalized, login } from "./helpers";

const stamp = Date.now().toString(36);
const typeSlug = `e2e-type-${stamp}`;
const placeSlug = `e2e-place-${stamp}`;
const expSlug = `e2e-entry-${stamp}`;
const title = `E2E entry ${stamp}`;

test.describe.configure({ mode: "serial" });

test("visitors cannot reach the CMS", async ({ page, request }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/experiences/new");
  await expect(page).toHaveURL(/\/admin\/login/);
  const res = await request.get("/admin/settings", { maxRedirects: 0 });
  expect([302, 303, 307, 308]).toContain(res.status());
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
});

test("there is no public registration", async ({ request }) => {
  for (const path of ["/admin/register", "/admin/signup", "/en/register"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect([307, 404]).toContain(res.status());
  }
});

test("rejects a wrong password", async ({ page }) => {
  await page.goto("/admin/login");
  await fillEmailIfShown(page);
  await page.fill("#password", "definitely-wrong");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("admin creates a type, a location and an experience, then publishes and archives it", async ({ page }) => {
  await login(page);

  // 1. Experience type with a dynamic field.
  await page.goto("/admin/experience-types/new");
  await fillLocalized(page, "name", `E2E type ${stamp}`, "نوع تجريبي");
  await page.locator('[name="slug"]').fill(typeSlug);
  await page.getByRole("button", { name: "Add field" }).click();
  await page.locator('[name="fields.0.key"]').fill("team_size");
  await page.locator('[name="fields.0.kind"]').selectOption("number");
  await fillLocalized(page, "fields.0.label", "Team size", "حجم الفريق");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/experience-types\/[0-9a-f-]{36}$/);

  // 2. Location with manually entered coordinates.
  await page.goto("/admin/locations");
  await page.getByRole("button", { name: "New location" }).click();
  const dialog = page.getByRole("dialog");
  await fillLocalized(page, "name", "E2E place", "مكان تجريبي");
  await dialog.locator('[name="slug"]').fill(placeSlug);
  await dialog.locator('[name="latitude"]').fill("21.4858");
  await dialog.locator('[name="longitude"]').fill("39.1925");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("E2E place").first()).toBeVisible();

  // 3. Experience saved as a draft.
  await page.goto("/admin/experiences/new");
  await page.locator('[name="slug"]').fill(expSlug);
  await fillLocalized(page, "title", title, "إدخال تجريبي");
  await fillLocalized(page, "summary", "Short summary.", "ملخص قصير.");
  await fillLocalized(page, "description", "A longer description.", "وصف أطول.");
  await page.locator('[name="typeId"]').selectOption({ label: `E2E type ${stamp}` });
  await page.locator('[name="locationId"]').selectOption({ label: "E2E place" });
  await page.locator('[name="customData.team_size"]').fill("4");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/admin\/experiences\/[0-9a-f-]{36}$/);
  const editUrl = page.url();
  const id = editUrl.split("/").pop()!;

  // Drafts are not public, but the admin preview works.
  expect((await page.request.get(`/en/experiences/${expSlug}`)).status()).toBe(404);
  await page.goto(`/admin/experiences/${id}/preview?locale=en`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("4").first()).toBeVisible();

  // 4. Publish.
  await page.goto(editUrl);
  await confirmAction(page, "Publish");
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();

  await page.goto(`/en/experiences/${expSlug}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("Team size")).toBeVisible();
  await page.goto("/ar/experiences");
  await expect(page.getByText("إدخال تجريبي").first()).toBeVisible();
  await page.goto("/en/journey");
  await page.getByRole("button", { name: "Enter Saudi Arabia" }).last().click();
  await expect(page.getByRole("button", { name: new RegExp(title) }).first()).toBeVisible();

  // 5. Edit the published item: the change goes live without republishing.
  await page.goto(editUrl);
  await page.locator('[name="summary.en"]').fill("Updated summary.");
  await page.getByRole("button", { name: "Update published version" }).click();
  await expect(page.getByText("You have unsaved changes.")).toBeHidden();
  await page.goto(`/en/experiences/${expSlug}`);
  await expect(page.getByText("Updated summary.")).toBeVisible();

  // 6. Archive: it disappears from the public site.
  await page.goto(editUrl);
  await confirmAction(page, "Archive");
  await expect(page.getByText("Archived", { exact: true }).first()).toBeVisible();
  expect((await page.request.get(`/en/experiences/${expSlug}`)).status()).toBe(404);
  await page.goto("/en/experiences");
  await expect(page.getByText(title)).toHaveCount(0);
});

test("sample content is never public", async ({ request }) => {
  for (const slug of ["sample-mawqfiplus", "sample-himayatik"]) {
    expect((await request.get(`/en/experiences/${slug}`)).status()).toBe(404);
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).not.toContain("sample-");
});

test("adds a location, skill, file and achievement without leaving the experience editor", async ({ page }) => {
  await login(page);
  const s = `${stamp}x`;
  await page.goto("/admin/experiences/new");
  await page.locator('[name="slug"]').fill(`inline-${s}`);
  await fillLocalized(page, "title", `Inline ${s}`, "تجربة مباشرة");
  await page.locator('[name="typeId"]').selectOption({ index: 1 });

  // New location from inside the form (slug left empty on purpose).
  await page.getByRole("button", { name: "New location" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.locator('[name="name.en"]').fill(`Inline place ${s}`);
  await dialog.locator('[name="name.ar"]').fill("مكان مباشر");
  await dialog.locator('[name="latitude"]').fill("24.7136");
  await dialog.locator('[name="longitude"]').fill("46.6753");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[name="locationId"] option:checked')).toHaveText(`Inline place ${s}`);
  await expect(page).toHaveURL(/\/admin\/experiences\/new$/); // the experience itself was not submitted

  // New skill, selected automatically.
  await page.getByRole("button", { name: "Add a new skill" }).click();
  dialog = page.getByRole("dialog");
  await dialog.locator('[name="name.en"]').fill(`Skill ${s}`);
  await dialog.locator('[name="name.ar"]').fill(`مهارة ${s}`);
  await dialog.locator('[name="category"]').fill("Testing");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("group", { name: "Skills" }).getByRole("checkbox", { name: `Skill ${s}`, checked: true })).toBeAttached();

  // Upload an image straight into the gallery.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  await page.locator('input[type="file"]').setInputFiles({ name: `cover-${s}.png`, mimeType: "image/png", buffer: png });
  await expect(page.locator('[name="coverMediaId"] option:checked')).toHaveText(`cover-${s}`);

  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/admin\/experiences\/[0-9a-f-]{36}$/);

  // Achievement linked to the saved experience.
  await page.getByRole("button", { name: "Add achievement" }).click();
  dialog = page.getByRole("dialog");
  await dialog.locator('[name="title.en"]').fill(`Award ${s}`);
  await dialog.locator('[name="title.ar"]').fill("جائزة");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: `Award ${s}` })).toBeVisible();

  // Everything was saved for real.
  await page.reload();
  await expect(page.locator('[name="locationId"] option:checked')).toHaveText(`Inline place ${s}`);
  await expect(page.getByRole("link", { name: `Award ${s}` })).toBeVisible();
});
