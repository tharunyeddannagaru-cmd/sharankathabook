"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Images,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Search,
  Settings,
  Sparkles,
  UserCircle2,
  Users,
  X,
  Zap,
} from "lucide-react";
import { logoutAction } from "@/app/(auth)/login/actions";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ADMIN_NAV_ITEMS, type AdminNavItem } from "@/lib/admin/navigation";
import { cn } from "@/lib/utils";

export interface AdminNotificationPreview {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

interface AdminShellProps {
  children: React.ReactNode;
  adminName: string;
  adminUsername: string;
  supabaseConfigured: boolean;
  notifications: AdminNotificationPreview[];
}

const ICONS: Record<AdminNavItem["icon"], React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  users: Users,
  palette: Palette,
  sparkles: Sparkles,
  "clipboard-list": ClipboardList,
  "list-ordered": ListOrdered,
  zap: Zap,
  activity: Activity,
  "check-circle": CheckCircle2,
  images: Images,
  "message-square": MessageSquare,
  "bar-chart-3": BarChart3,
  settings: Settings,
};

export function AdminShell({
  children,
  adminName,
  adminUsername,
  supabaseConfigured,
  notifications,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      router.push("/admin");
      return;
    }
    const matchingModule = ADMIN_NAV_ITEMS.find((item) =>
      item.label.toLowerCase().includes(trimmed.toLowerCase())
    );
    if (matchingModule) {
      router.push(matchingModule.href);
      return;
    }
    router.push(`/admin?q=${encodeURIComponent(trimmed)}`);
  }

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = ICONS[item.icon];
        const isActive =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-gold-500 text-maroon-950 font-semibold shadow-sm"
                : "text-ivory-100/90 hover:bg-maroon-800/80 hover:text-gold-200"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                isActive ? "text-maroon-950" : "text-gold-400"
              )}
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-ivory-100 flex">
      {/* Desktop Royal Maroon Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 skb-royal-gradient border-r border-gold-500/40 z-30">
        <div className="px-4 py-4 border-b border-gold-500/30">
          <Link href="/admin" className="block">
            <BrandLogo variant="sidebar" tone="dark" priority />
          </Link>
        </div>
        {renderNavLinks()}
        <div className="p-3 border-t border-gold-500/30 text-[11px] text-gold-200/80">
          <p className="font-semibold">11 Power Looms &bull; Admin Control</p>
          <p className="text-gold-400/80 mt-0.5">
            {supabaseConfigured ? "Supabase Connected" : "Local Setup Pending"}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] skb-royal-gradient flex flex-col z-10 border-r border-gold-500/40">
            <div className="px-4 py-4 border-b border-gold-500/30 flex items-center justify-between">
              <BrandLogo variant="sidebar" tone="dark" />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-gold-200 hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gold-500/35 px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-xl border border-gold-500/40 p-2 text-maroon-900 hover:bg-ivory-200"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="lg:hidden">
                <BrandLogo variant="compact" tone="light" />
              </div>

              <form
                onSubmit={handleSearchSubmit}
                className="hidden md:flex items-center relative w-72 xl:w-96"
              >
                <Search className="h-4 w-4 text-gold-700 absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search workers, looms, assignments, or modules..."
                  className="w-full rounded-xl border border-gold-500/40 bg-ivory-50 pl-9 pr-3 py-2 text-xs sm:text-sm text-charcoal-900 placeholder:text-charcoal-500/70 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
                />
              </form>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 relative">
              {/* Notification Centre */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Toggle notification centre"
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  className="relative rounded-xl border border-gold-500/40 bg-ivory-50 p-2 text-maroon-900 hover:bg-ivory-200 cursor-pointer"
                >
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 ? (
                    <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-maroon-700 text-[10px] font-bold text-white flex items-center justify-center">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white border border-gold-500/40 shadow-lg p-3 z-40">
                    <div className="flex items-center justify-between pb-2 border-b border-ivory-300">
                      <p className="font-display text-sm font-bold text-maroon-900">
                        Notification Centre
                      </p>
                      <span className="text-[11px] text-charcoal-500">
                        {unreadCount} unread
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-5 text-center text-xs text-charcoal-500">
                        No notifications yet. Alerts appear here when workers
                        submit completions or queues run empty.
                      </p>
                    ) : (
                      <ul className="divide-y divide-ivory-200 max-h-64 overflow-y-auto">
                        {notifications.map((notif) => (
                          <li key={notif.id} className="py-2.5 text-xs">
                            <p className="font-semibold text-maroon-900">
                              {notif.title}
                            </p>
                            <p className="text-charcoal-600 mt-0.5">
                              {notif.message}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-gold-500/40 bg-ivory-50 px-2.5 py-1.5 text-left hover:bg-ivory-200 cursor-pointer"
                >
                  <UserCircle2 className="h-6 w-6 text-maroon-800 shrink-0" />
                  <div className="hidden sm:block leading-tight">
                    <p className="text-xs font-bold text-maroon-900">
                      {adminName}
                    </p>
                    <p className="text-[11px] text-charcoal-500">
                      @{adminUsername}
                    </p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-charcoal-500" />
                </button>

                {profileOpen ? (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white border border-gold-500/40 shadow-lg p-2 z-40 space-y-1">
                    <Link
                      href="/admin/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-charcoal-900 hover:bg-ivory-100"
                    >
                      <Settings className="h-4 w-4 text-maroon-700" />
                      Admin Settings
                    </Link>
                    <form action={logoutAction}>
                      <button
                        type="submit"
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        {!supabaseConfigured ? (
          <div className="bg-amber-50 border-b border-amber-300 px-4 sm:px-6 py-2 text-xs text-amber-900">
            <strong>Database &amp; Auth Not Connected Yet:</strong> Displaying
            live schema defaults (`0` records). Configure Supabase keys in{" "}
            <code className="font-mono">.env.local</code> and apply migrations
            in Phase 11.
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
