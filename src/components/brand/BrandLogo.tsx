import Image from "next/image";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  variant?: "full" | "sidebar" | "compact";
  tone?: "light" | "dark";
  className?: string;
  priority?: boolean;
}

/**
 * Renders the unmodified official SHARAN KATHA BOOK maroon-and-gold logo.
 * - "full": Desktop login & splash screens
 * - "sidebar": Admin sidebar header
 * - "compact": Mobile worker/admin top bars
 */
export function BrandLogo({
  variant = "full",
  tone = "light",
  className,
  priority = false,
}: BrandLogoProps) {
  if (variant === "full") {
    return (
      <div className={cn("flex flex-col items-center text-center", className)}>
        <div className="relative h-36 w-36 sm:h-44 sm:w-44 drop-shadow-md">
          <Image
            src={BRAND.logoPath}
            alt={BRAND.name}
            fill
            sizes="(max-width: 640px) 144px, 176px"
            className="object-contain"
            priority={priority}
          />
        </div>
        <div className="mt-3 space-y-1">
          <h1
            className={cn(
              "font-display text-xl sm:text-2xl font-bold tracking-wide",
              tone === "dark" ? "text-gold-200" : "text-maroon-900"
            )}
          >
            {BRAND.name}
          </h1>
          <p
            className={cn(
              "text-xs font-medium tracking-wider uppercase",
              tone === "dark" ? "text-gold-400" : "text-gold-700"
            )}
          >
            {BRAND.subtitle}
          </p>
        </div>
      </div>
    );
  }

  if (variant === "sidebar") {
    return (
      <div className={cn("flex items-center gap-3", className)}>
        <div className="relative h-12 w-12 shrink-0">
          <Image
            src={BRAND.logoPath}
            alt={BRAND.name}
            fill
            sizes="48px"
            className="object-contain"
            priority={priority}
          />
        </div>
        <div className="min-w-0">
          <p className="font-display text-sm font-bold tracking-wide text-gold-200 truncate">
            {BRAND.name}
          </p>
          <p className="text-[11px] font-medium text-gold-400/90 truncate">
            {BRAND.tagline}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="relative h-9 w-9 shrink-0">
        <Image
          src={BRAND.logoPath}
          alt={BRAND.name}
          fill
          sizes="36px"
          className="object-contain"
          priority={priority}
        />
      </div>
      <div className="min-w-0 leading-tight">
        <span
          className={cn(
            "block font-display text-sm font-bold tracking-wide truncate",
            tone === "dark" ? "text-gold-200" : "text-maroon-900"
          )}
        >
          {BRAND.name}
        </span>
        <span
          className={cn(
            "block text-[10px] font-semibold uppercase tracking-wider truncate",
            tone === "dark" ? "text-gold-400" : "text-gold-700"
          )}
        >
          Power Loom System
        </span>
      </div>
    </div>
  );
}
