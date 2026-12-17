import { cn } from "@/lib/utils";
import type { AssignmentStatus } from "@/types/domain";

export type ExtendedStatus =
  | AssignmentStatus
  | "ACTIVE"
  | "INACTIVE"
  | "PAUSED"
  | "WAITING FOR NEXT SAREE";

const STATUS_STYLES: Record<ExtendedStatus, string> = {
  QUEUED: "bg-ivory-200 text-charcoal-700 border-ivory-300",
  ASSIGNED: "bg-gold-100 text-maroon-900 border-gold-500/60",
  ACCEPTED: "bg-amber-100 text-amber-900 border-amber-300",
  "IN PROGRESS": "bg-maroon-100 text-maroon-800 border-maroon-600/40",
  "COMPLETION SUBMITTED": "bg-sky-100 text-sky-900 border-sky-300",
  VERIFIED: "bg-emerald-100 text-emerald-900 border-emerald-300",
  REJECTED: "bg-red-100 text-red-900 border-red-300",
  CANCELLED: "bg-stone-200 text-stone-700 border-stone-300",
  ACTIVE: "bg-emerald-100 text-emerald-900 border-emerald-300",
  INACTIVE: "bg-stone-200 text-stone-700 border-stone-300",
  PAUSED: "bg-amber-100 text-amber-900 border-amber-400",
  "WAITING FOR NEXT SAREE": "bg-gold-100 text-gold-700 border-gold-400",
};

export interface StatusBadgeProps {
  status: ExtendedStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap",
        STATUS_STYLES[status],
        className
      )}
    >
      {status}
    </span>
  );
}
