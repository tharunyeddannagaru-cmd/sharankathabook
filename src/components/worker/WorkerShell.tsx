"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightCircle,
  History,
  Layers,
  LogOut,
  User,
} from "lucide-react";
import { logoutAction } from "@/app/(auth)/login/actions";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { InstallAppBanner } from "@/components/pwa/InstallAppBanner";
import { cn } from "@/lib/utils";

interface WorkerShellProps {
  children: React.ReactNode;
  workerName: string;
  workerCode: string;
  loomNumber: string;
  supabaseConfigured: boolean;
}

const WORKER_TABS = [
  { href: "/worker", label: "Current", icon: Layers },
  { href: "/worker/next", label: "Next Saree", icon: ArrowRightCircle },
  { href: "/worker/history", label: "History", icon: History },
  { href: "/worker/profile", label: "Profile", icon: User },
] as const;

export function WorkerShell({
  children,
  workerName,
  workerCode,
  loomNumber,
  supabaseConfigured,
}: WorkerShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-ivory-100 flex flex-col pb-20 sm:pb-8">
      {/* Top Maroon Header */}
      <header className="sticky top-0 z-30 skb-royal-gradient border-b border-gold-500/40 px-4 py-3 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <Link href="/worker" className="min-w-0">
            <BrandLogo variant="compact" tone="dark" priority />
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right leading-tight hidden xs:block sm:block">
              <p className="text-xs font-bold text-gold-200 truncate max-w-[140px]">
                {workerName}
              </p>
              <p className="text-[11px] font-medium text-gold-400">
                {workerCode} &bull; {loomNumber}
              </p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                aria-label="Sign out"
                className="rounded-xl border border-gold-500/40 bg-maroon-900/70 px-2.5 py-2 text-xs font-semibold text-gold-200 hover:bg-maroon-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </form>
          </div>
        </div>

        {/* Desktop / Tablet Secondary Nav */}
        <nav className="hidden sm:flex max-w-3xl mx-auto mt-3 pt-2.5 border-t border-gold-500/25 gap-2">
          {WORKER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.href === "/worker"
                ? pathname === "/worker" ||
                  pathname.startsWith("/worker/assignments")
                : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 rounded-xl py-2 px-3 text-xs font-semibold transition-colors",
                  active
                    ? "bg-gold-500 text-maroon-950 shadow-sm"
                    : "text-ivory-100/90 hover:bg-maroon-800/80"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {!supabaseConfigured ? (
        <div className="bg-amber-50 border-b border-amber-300 px-4 py-2 text-xs text-amber-900 text-center">
          <strong>Database &amp; Auth Not Connected Yet:</strong> Showing
          live schema defaults. Configure Supabase in{" "}
          <code className="font-mono">.env.local</code> in Phase 11.
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-5 space-y-5">
        <InstallAppBanner />
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Worker Mobile Navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-gold-500/40 shadow-[0_-4px_16px_rgba(74,8,16,0.08)] pb-safe"
      >
        <div className="grid grid-cols-4">
          {WORKER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.href === "/worker"
                ? pathname === "/worker" ||
                  pathname.startsWith("/worker/assignments")
                : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-semibold transition-colors",
                  active
                    ? "text-maroon-900 bg-gold-100/70 border-t-2 border-maroon-700"
                    : "text-charcoal-500 hover:text-maroon-800"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    active ? "text-maroon-700" : "text-charcoal-500"
                  )}
                />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
