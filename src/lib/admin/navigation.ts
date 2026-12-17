export interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  icon:
    | "layout-dashboard"
    | "users"
    | "palette"
    | "sparkles"
    | "clipboard-list"
    | "list-ordered"
    | "zap"
    | "activity"
    | "check-circle"
    | "images"
    | "message-square"
    | "bar-chart-3"
    | "settings";
  phase: string;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: "overview",
    label: "Dashboard Overview",
    href: "/admin",
    icon: "layout-dashboard",
    phase: "Phase 4",
  },
  {
    id: "workers",
    label: "Worker Management",
    href: "/admin/workers",
    icon: "users",
    phase: "Phase 6",
  },
  {
    id: "combinations",
    label: "Colour Combination Library",
    href: "/admin/combinations",
    icon: "palette",
    phase: "Phase 7",
  },
  {
    id: "designs",
    label: "Saree Design Management",
    href: "/admin/designs",
    icon: "sparkles",
    phase: "Phase 8",
  },
  {
    id: "assignments",
    label: "Saree Assignment Management",
    href: "/admin/assignments",
    icon: "clipboard-list",
    phase: "Phase 9",
  },
  {
    id: "queues",
    label: "Worker Assignment Queues",
    href: "/admin/queues",
    icon: "list-ordered",
    phase: "Phase 9",
  },
  {
    id: "auto-assignment",
    label: "Automatic Assignment",
    href: "/admin/auto-assignment",
    icon: "zap",
    phase: "Phase 10",
  },
  {
    id: "tracking",
    label: "Production Tracking",
    href: "/admin/tracking",
    icon: "activity",
    phase: "Phase 14",
  },
  {
    id: "completed",
    label: "Completed Sarees",
    href: "/admin/completed",
    icon: "check-circle",
    phase: "Phase 13",
  },
  {
    id: "gallery",
    label: "Completion Photo Gallery",
    href: "/admin/gallery",
    icon: "images",
    phase: "Phase 13",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Notifications",
    href: "/admin/whatsapp",
    icon: "message-square",
    phase: "Phase 12",
  },
  {
    id: "reports",
    label: "Production Reports",
    href: "/admin/reports",
    icon: "bar-chart-3",
    phase: "Phase 14",
  },
  {
    id: "settings",
    label: "Admin Settings",
    href: "/admin/settings",
    icon: "settings",
    phase: "Phase 11",
  },
];
