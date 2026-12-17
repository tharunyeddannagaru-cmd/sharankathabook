# SHARAN KATHA BOOK

**Power Loom Saree Production Management System** (*Weave • Manage • Grow*)

Independent production management platform for **1 Admin + 11 Individual Power Loom Workers** (`Loom 01`–`Loom 11`), built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth, Storage, Realtime)**, **Meta WhatsApp Business Cloud API**, and **Vercel**.

---

## Key Capabilities

- **Official Maroon & Gold Branding:** Preserves the unmodified official SHARAN KATHA BOOK logo across Admin, Worker, Login, and PWA screens.
- **Admin Control Portal (`/admin`):**
  - 10 real-time KPI statistics, 7-day production analytics, and 13 sidebar modules.
  - **Worker Management (`/admin/workers`):** Provision and manage Worker 01–11 (Loom 01–11), update phone numbers, reset passwords, activate/deactivate accounts without losing production history.
  - **Colour Combination Library (`/admin/combinations`):** Unlimited combinations with Body, Border, Pallu & extra thread HEX swatches, reference images, and weaving instructions.
  - **Saree Design Management (`/admin/designs`):** Reusable saree design specs linked to default colour combinations and reference photos.
  - **Independent Worker Queues (`/admin/queues` & `/admin/assignments`):** Add single/batch assignments per loom, edit pending assignments, reorder sequence, pause/resume queues, and cancel pending items.
  - **Fully Automatic Next-Saree Assignment Engine (`/admin/auto-assignment`):** Atomic PostgreSQL RPC (`complete_and_advance_assignment`) with row locking, idempotency protection, mandatory completion photo gate, permanent `production_history` archival, and empty-queue admin alerts.
  - **Completion Photo Verification (`/admin/completed` & `/admin/gallery`):** Async Verify/Reject review without delaying the worker's next queued saree.
  - **Production Tracking & 8 Reports (`/admin/tracking` & `/admin/reports`):** Daily, Weekly, Monthly, Worker-wise, Saree Design, Pending, Completed, and Production Efficiency reports with CSV & PDF downloads.
  - **WhatsApp Cloud API (`/admin/whatsapp`):** Approved template notifications, opt-in consent registry, webhook delivery status tracking, and retry queue.
- **Mobile-First Worker PWA (`/worker`):**
  - Installable standalone web app with large visual colour swatches, weaving instructions, camera/gallery completion photo capture, and big **START WEAVING** / **DONE / SUBMIT COMPLETION** controls.

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Supabase (and optional Meta WhatsApp) credentials:
   ```bash
   cp .env.example .env.local
   ```
3. Run checks:
   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run dev
   ```

---

## Database Setup (Supabase)

Run the SQL migrations in `supabase/migrations/` in exact order inside **Supabase Dashboard → SQL Editor**:
1. `0001_enums_and_core_tables.sql`
2. `0002_queues_logs_history_notifications.sql`
3. `0003_rls_policies_and_storage.sql`
4. `0004_auto_assignment_rpc.sql`
5. `0005_realtime_and_seed_helpers.sql`
6. `0006_schema_grants.sql`

Then create your Admin user in **Supabase Authentication → Users** and insert their profile row using `supabase/seed.sql`.

---

## GitHub & Vercel Deployment

1. Push the repository to GitHub (never commit `.env.local`).
2. Import the GitHub repository in **Vercel** (`https://vercel.com/new`).
3. Configure Environment Variables in **Vercel Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_APP_NAME="SHARAN KATHA BOOK"`
   - `NEXT_PUBLIC_APP_URL=https://<your-vercel-domain>`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(Server-only)*
   - *(Optional / when ready)* `WHATSAPP_API_VERSION`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ADMIN_ALERT_PHONE`
4. Deploy and set your Meta WhatsApp Webhook URL to `https://<your-vercel-domain>/api/webhooks/whatsapp`.
