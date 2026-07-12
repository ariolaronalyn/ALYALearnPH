import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
// require (not import): db/index.ts reads process.env.DATABASE_URL at module load, and `import`
// bindings are hoisted above this file's dotenv.config() call — require() runs in place instead
// (same reasoning as ../seed.ts).
const { db } = require("../index") as typeof import("../index");
const { users } = require("../schema") as typeof import("../schema");

// Manual §21 Phase 1 acceptance criteria only requires the super admin to be "seeded" — there's
// no forced-reset column in the 16-table DDL, so this is a dev convenience (print the temp
// password once) rather than a DB-enforced force-reset flag. See implementation plan §3.
export async function seedSuperAdmin() {
  const email = process.env.SUPER_ADMIN_EMAIL;
  if (!email) throw new Error("SUPER_ADMIN_EMAIL is not set in .env.local");

  const existing = await db.select().from(users).where(eq(users.email, email));
  if (existing.length > 0) {
    console.log(`Super admin ${email} already exists (id=${existing[0].id}) — skipping.`);
    return;
  }

  const password = randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);

  await db.insert(users).values({
    name: "Super Admin",
    email,
    passwordHash,
    role: "super_admin",
    authProvider: "email",
  });

  console.log(`Seeded super admin ${email}`);
  console.log(`  temporary password: ${password}`);
  console.log(`  (dev-only — rotate this after first login; see note above)`);
}

// Standalone entrypoint — `pnpm db:seed:admin` runs this file directly via tsx. When imported
// by ../seed.ts instead, require.main !== module, so this block is skipped there.
if (require.main === module) {
  seedSuperAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
