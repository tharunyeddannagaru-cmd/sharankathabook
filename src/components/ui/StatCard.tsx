import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "maroon" | "gold" | "emerald" | "amber";
  className?: string;
}

const iconToneStyles: Record<NonNullable<StatCardProps["tone"]>, string> = {
  maroon: "bg-maroon-100 text-maroon-800 border-maroon-600/20",
  gold: "bg-gold-100 text-gold-700 border-gold-500/40",
  emerald: "bg-emerald-100 text-emerald-800 border-emerald-300",
  amber: "bg-amber-100 text-amber-800 border-amber-300",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "maroon",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-white border border-gold-500/35 p-4 sm:p-5 shadow-[0_4px_18px_-4px_rgba(74,8,16,0.07)] flex items-start justify-between gap-3",
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-500 truncate">
          {label}
        </p>
        <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-maroon-900 tabular-nums">
          {value}
        </p>
        {hint ? (
          <p className="mt-1 text-xs text-charcoal-500 truncate">{hint}</p>
        ) : null}
      </div>
      {Icon ? (
        <div
          className={cn(
            "h-10 w-10 rounded-xl border flex items-center justify-center shrink-0",
            iconToneStyles[tone]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      ) : null}
    </div>
  );
}
