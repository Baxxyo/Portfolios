import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asRole, createTestDb, seed } from "./pg-harness";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const L = (en: string, ar: string) => JSON.stringify({ en, ar });

let db: PGlite;
let typeId: string;

beforeAll(async () => {
  db = await createTestDb();
  await seed(db);
  await db.query(`insert into auth.users (id, email) values ($1, 'admin@example.test'), ($2, 'other@example.test')`, [ADMIN, OTHER]);
  await db.query(`insert into public.admin_users (user_id) values ($1)`, [ADMIN]);
  typeId = (await db.query<{ id: string }>(`select id from public.experience_types order by sort_order limit 1`)).rows[0].id;
});
afterAll(async () => db?.close());

const count = async (sql: string, params: unknown[] = []) => Number((await db.query<{ n: number }>(sql, params)).rows[0].n);

describe("seed", () => {
  it("ships sample content as unpublished drafts only", async () => {
    expect(await count(`select count(*)::int n from public.experiences where status = 'published'`)).toBe(0);
    expect(await count(`select count(*)::int n from public.experiences where is_sample = false`)).toBe(0);
    expect(await count(`select count(*)::int n from public.locations`)).toBe(0);
  });
});

describe("row level security", () => {
  it("hides drafts from visitors and shows published experiences", async () => {
    await db.query(
      `insert into public.experiences (slug, type_id, title, summary, description, status, show_on_map)
       values ('pub-one', $1, $2, $2, $2, 'published', false), ('draft-one', $1, $3, default, default, 'draft', false)`,
      [typeId, L("Pub", "منشور"), L("Draft", "")],
    );
    const slugs = await asRole(db, "anon", null, async () =>
      (await db.query<{ slug: string }>(`select slug from public.experiences`)).rows.map((r) => r.slug),
    );
    expect(slugs).toContain("pub-one");
    expect(slugs).not.toContain("draft-one");
    expect(slugs.some((s) => s.startsWith("sample-"))).toBe(false);
  });

  it("does not let visitors or non-admin users write", async () => {
    for (const [role, sub] of [["anon", null], ["authenticated", OTHER]] as const) {
      await expect(
        asRole(db, role, sub, () =>
          db.query(`insert into public.experiences (slug, type_id, title) values ('hack-${role}', $1, $2)`, [typeId, L("x", "")]),
        ),
      ).rejects.toThrow(/row-level security|permission denied/);
      // A write is either refused outright (no grant) or silently matches zero rows (RLS).
      const affected = (sql: string, params: unknown[] = []) =>
        asRole(db, role, sub, async () => (await db.query(sql, params)).affectedRows).catch((e: Error) => {
          expect(e.message).toMatch(/permission denied/);
          return 0;
        });
      expect(await affected(`update public.site_settings set tagline = $1`, [L("pwned", "")])).toBe(0);
      expect(await affected(`delete from public.experience_types`)).toBe(0);
    }
  });

  it("does not let a non-admin read drafts or the admin list", async () => {
    const rows = await asRole(db, "authenticated", OTHER, async () => ({
      drafts: (await db.query(`select 1 from public.experiences where status <> 'published'`)).rows.length,
      admins: (await db.query(`select 1 from public.admin_users`)).rows.length,
      audit: (await db.query(`select 1 from public.audit_logs`)).rows.length,
    }));
    expect(rows).toEqual({ drafts: 0, admins: 0, audit: 0 });
  });

  it("lets the admin read and write everything", async () => {
    await asRole(db, "authenticated", ADMIN, async () => {
      expect((await db.query(`select 1 from public.experiences where status = 'draft'`)).rows.length).toBeGreaterThan(0);
      await db.query(`insert into public.locations (slug, name) values ('admin-place', $1)`, [L("Place", "مكان")]);
      const r = await db.query(`update public.experiences set status = 'review' where slug = 'draft-one'`);
      expect(r.affectedRows).toBe(1);
    });
  });

  it("allows only one admin", async () => {
    await expect(db.query(`insert into public.admin_users (user_id) values ($1)`, [OTHER])).rejects.toThrow();
  });
});

describe("database guarantees", () => {
  it("refuses to publish incomplete bilingual content", async () => {
    await expect(db.query(`update public.experiences set status = 'published' where slug = 'draft-one'`)).rejects.toThrow(
      /experiences_publishable/,
    );
  });

  it("stamps published_at when an item is published and clears it when unpublished", async () => {
    await db.query(`update public.experiences set summary = $1, description = $1, title = $1 where slug = 'draft-one'`, [
      L("Done", "تم"),
    ]);
    await db.query(`update public.experiences set status = 'published' where slug = 'draft-one'`);
    const pub = await db.query<{ published_at: string | null }>(`select published_at from public.experiences where slug = 'draft-one'`);
    expect(pub.rows[0].published_at).not.toBeNull();
    await db.query(`update public.experiences set status = 'draft' where slug = 'draft-one'`);
    const un = await db.query<{ published_at: string | null }>(`select published_at from public.experiences where slug = 'draft-one'`);
    expect(un.rows[0].published_at).toBeNull();
  });

  it("only exposes locations that a published experience uses", async () => {
    const names = await asRole(db, "anon", null, async () =>
      (await db.query<{ slug: string }>(`select slug from public.locations`)).rows.map((r) => r.slug),
    );
    expect(names).not.toContain("admin-place");
  });
});

describe("storage policies", () => {
  it("lets only the admin write media objects", async () => {
    await expect(
      asRole(db, "authenticated", OTHER, () => db.query(`insert into storage.objects (bucket_id, name) values ('public-media', 'x.png')`)),
    ).rejects.toThrow(/row-level security|permission denied/);
    await expect(
      asRole(db, "anon", null, () => db.query(`insert into storage.objects (bucket_id, name) values ('private-media', 'x.pdf')`)),
    ).rejects.toThrow(/row-level security|permission denied/);
    await asRole(db, "authenticated", ADMIN, () =>
      db.query(`insert into storage.objects (bucket_id, name) values ('private-media', 'cv.pdf')`),
    );
    const visible = await asRole(db, "anon", null, async () => (await db.query(`select 1 from storage.objects`)).rows.length);
    expect(visible).toBe(0);
  });
});
