/**
 * Verification script to check project setup
 * Run with: npx tsx scripts/verify-setup.ts
 */

import { createClient } from "@supabase/supabase-js";

const REQUIRED_ENV_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN",
];

const REQUIRED_TABLES = [
  "profiles",
  "locations",
  "maps",
  "map_locations",
  "games",
  "rounds",
  "guesses",
  "rooms",
  "room_players",
  "room_rounds",
  "matches",
  "daily_challenges",
  "challenge_links",
];

async function verify() {
  console.log("🔍 Verifying OpenGuessr setup...\n");

  // Check environment variables
  console.log("1. Checking environment variables...");
  const missingVars = REQUIRED_ENV_VARS.filter((v) => !process.env[v]);
  if (missingVars.length > 0) {
    console.error("   ❌ Missing:", missingVars.join(", "));
    console.error("   → Check your .env.local file");
    process.exit(1);
  }
  console.log("   ✓ All environment variables set\n");

  // Check Supabase connection
  console.log("2. Checking Supabase connection...");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    const { data, error } = await supabase.from("maps").select("count");
    if (error) throw error;
    console.log("   ✓ Supabase connection successful\n");
  } catch (error) {
    console.error("   ❌ Failed to connect to Supabase");
    console.error("   →", error);
    process.exit(1);
  }

  // Check tables exist
  console.log("3. Checking database tables...");
  const { data: tables } = await supabase
    .from("information_schema.tables")
    .select("table_name")
    .eq("table_schema", "public");

  const tableNames = tables?.map((t: { table_name: string }) => t.table_name) || [];
  const missingTables = REQUIRED_TABLES.filter((t) => !tableNames.includes(t));

  if (missingTables.length > 0) {
    console.error("   ❌ Missing tables:", missingTables.join(", "));
    console.error("   → Run: supabase db push");
    process.exit(1);
  }
  console.log(`   ✓ All ${REQUIRED_TABLES.length} tables exist\n`);

  // Check default World map
  console.log("4. Checking default World map...");
  const { data: worldMap } = await supabase
    .from("maps")
    .select("*")
    .eq("id", "a0000000-0000-0000-0000-000000000001")
    .single();

  if (!worldMap) {
    console.error("   ❌ Default World map not found");
    console.error("   → Run: supabase db seed");
    process.exit(1);
  }
  console.log(`   ✓ World map exists: "${worldMap.name}"\n`);

  // Check RLS policies
  console.log("5. Checking RLS policies...");
  const { data: policies } = await supabase
    .from("pg_policies")
    .select("tablename, policyname");

  const policyCount = policies?.length || 0;
  if (policyCount === 0) {
    console.error("   ❌ No RLS policies found");
    console.error("   → Check your migrations");
    process.exit(1);
  }
  console.log(`   ✓ ${policyCount} RLS policies active\n`);

  console.log("✅ All checks passed! Project setup is complete.");
  console.log("\nNext steps:");
  console.log("  → npm run dev");
  console.log("  → Open http://localhost:3000");
  console.log("  → Test location pipeline at /test-location");
}

verify().catch((error) => {
  console.error("❌ Verification failed:", error);
  process.exit(1);
});
