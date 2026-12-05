/**
 * Smoke test Neon tables + basic inserts via postgres driver.
 * Does not use Next path aliases.
 */
import postgres from "postgres";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error(
    "DATABASE_URL is required. Set it in the environment before running this script.",
  );
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false });

try {
  const tables = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;
  console.log(
    "tables:",
    tables.map((t) => t.table_name).join(", "),
  );

  const required = [
    "users",
    "organizations",
    "memberships",
    "recipes",
    "media_assets",
    "delete_requests",
    "join_requests",
  ];
  for (const t of required) {
    if (!tables.some((r) => r.table_name === t)) {
      throw new Error(`Missing table: ${t}`);
    }
  }
  console.log("all required tables present");

  const email = `smoke_${Date.now()}@test.local`;
  const userId = crypto.randomUUID();
  const orgId = crypto.randomUUID();
  const recipeId = crypto.randomUUID();
  const hash = await bcrypt.hash("password123", 10);

  await sql`
    INSERT INTO users (id, email, name, password_hash, created_at)
    VALUES (${userId}, ${email}, ${"Smoke Tester"}, ${hash}, NOW())
  `;
  console.log("user ok", email);

  await sql`
    INSERT INTO organizations (id, name, slug, invite_code, created_at)
    VALUES (${orgId}, ${"Smoke Co " + Date.now()}, ${"smoke-" + Date.now()}, ${"ABCD-1234"}, NOW())
  `;
  console.log("org ok", orgId);

  await sql`
    INSERT INTO memberships (id, organization_id, user_id, role, created_at)
    VALUES (${crypto.randomUUID()}, ${orgId}, ${userId}, ${"owner"}, NOW())
  `;
  console.log("membership ok");

  await sql`
    INSERT INTO recipes (
      id, organization_id, title, process_type, substrate, brand_sku,
      temperature_f, pressure, peel_type, needs_prepress, press_seconds,
      needs_second_press, protective_sheet_notes, notes, created_by, created_at, updated_at
    ) VALUES (
      ${recipeId}, ${orgId}, ${"Smoke Tee"}, ${"dtf"}, ${"shirt"}, ${"SKU1"},
      ${320}, ${"medium"}, ${"cold"}, ${false}, ${15},
      ${false}, ${""}, ${"neon smoke"}, ${userId}, NOW(), NOW()
    )
  `;
  console.log("company recipe ok", recipeId);

  const privateId = crypto.randomUUID();
  await sql`
    INSERT INTO recipes (
      id, organization_id, title, process_type, substrate, brand_sku,
      temperature_f, pressure, peel_type, needs_prepress, press_seconds,
      needs_second_press, protective_sheet_notes, notes, created_by, created_at, updated_at
    ) VALUES (
      ${privateId}, ${null}, ${"Private Smoke"}, ${"sublimation"}, ${"mug"}, ${""},
      ${400}, ${"firm"}, ${"n/a"}, ${false}, ${60},
      ${false}, ${""}, ${""}, ${userId}, NOW(), NOW()
    )
  `;
  console.log("private recipe ok", privateId);

  const count = await sql`SELECT count(*)::int AS c FROM recipes WHERE created_by = ${userId}`;
  console.log("recipes for user", count[0].c);

  console.log("SMOKE_OK");
} catch (e) {
  console.error("SMOKE_FAIL", e);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
