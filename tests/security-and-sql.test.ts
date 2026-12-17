import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();

function collectFiles(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

test("Client components never import server secrets or service-role clients", () => {
  const srcFiles = collectFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
  const forbiddenInClient = [
    "process.env.SUPABASE_SERVICE_ROLE_KEY",
    "process.env.WHATSAPP_ACCESS_TOKEN",
    "process.env.WHATSAPP_APP_SECRET",
    "process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN",
    "@/lib/supabase/admin",
    "@/lib/whatsapp/client",
    "@/lib/whatsapp/retry",
  ];

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    const isClient =
      content.startsWith('"use client"') || content.startsWith("'use client'");
    if (!isClient) continue;

    for (const token of forbiddenInClient) {
      assert.equal(
        content.includes(token),
        false,
        `Client component ${path.relative(ROOT, file)} must not reference ${token}`
      );
    }
  }
});

test("Next.js config enforces security headers while permitting camera for worker photos", () => {
  const nextConfigText = fs.readFileSync(
    path.join(ROOT, "next.config.ts"),
    "utf8"
  );
  assert.ok(nextConfigText.includes("X-Content-Type-Options"));
  assert.ok(nextConfigText.includes("X-Frame-Options"));
  assert.ok(nextConfigText.includes("Referrer-Policy"));
  assert.ok(nextConfigText.includes("camera=(self)"));
});

test("SQL migrations define all 14 tables, RLS, concurrency constraints, and atomic RPCs", () => {
  const migrationsDir = path.join(ROOT, "supabase", "migrations");
  const sqlFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const fullSql = sqlFiles
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), "utf8"))
    .join("\n");

  const requiredTables = [
    "profiles",
    "workers",
    "colour_combinations",
    "saree_designs",
    "saree_reference_images",
    "assignments",
    "worker_assignment_queues",
    "production_logs",
    "completion_photos",
    "notifications",
    "notification_logs",
    "production_history",
    "admin_settings",
    "audit_logs",
  ];

  for (const table of requiredTables) {
    assert.ok(
      fullSql.includes(`create table if not exists public.${table}`),
      `Missing table creation for public.${table}`
    );
    assert.ok(
      fullSql.includes(`alter table public.${table} enable row level security`),
      `Missing RLS enablement for public.${table}`
    );
  }

  // Critical concurrency, idempotency & auto-assignment safety checks
  assert.ok(fullSql.includes("idx_assignments_one_active_per_worker"));
  assert.ok(fullSql.includes("submission_idempotency_key text unique"));
  assert.ok(fullSql.includes("idx_worker_queue_active_seq"));
  assert.ok(fullSql.includes("function public.start_weaving_assignment"));
  assert.ok(fullSql.includes("function public.complete_and_advance_assignment"));
  assert.ok(fullSql.includes("function public.promote_next_queued_assignment"));
  assert.ok(fullSql.includes("for update skip locked"));
  assert.ok(fullSql.includes("QUEUE_EMPTY"));
  assert.ok(fullSql.includes("supabase_realtime"));
});
