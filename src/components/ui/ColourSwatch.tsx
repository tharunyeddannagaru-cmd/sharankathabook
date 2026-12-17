import { cn } from "@/lib/utils";
import type { AdditionalThreadColour } from "@/types/domain";

export interface SwatchItem {
  label: string;
  colourName: string;
  hex: string;
  notes?: string;
}

export interface ColourSwatchStripProps {
  bodyName: string;
  bodyHex: string;
  borderName: string;
  borderHex: string;
  palluName: string;
  palluHex: string;
  additionalThreads?: AdditionalThreadColour[];
  size?: "sm" | "lg";
  className?: string;
}

function normalizeHex(hex: string): string {
  const cleaned = hex.trim();
  return /^#[0-9A-Fa-f]{3,8}$/.test(cleaned) ? cleaned : "#6B0F1A";
}

export function ColourSwatchTile({
  label,
  colourName,
  hex,
  notes,
  size = "lg",
}: SwatchItem & { size?: "sm" | "lg" }) {
  const safeHex = normalizeHex(hex);

  return (
    <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-2.5 flex items-center gap-3">
      <div
        className={cn(
          "shrink-0 rounded-lg border border-black/15 shadow-inner",
          size === "lg" ? "h-14 w-14" : "h-10 w-10"
        )}
        style={{ backgroundColor: safeHex }}
        aria-label={`${label}: ${colourName} (${safeHex})`}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-700">
          {label}
        </p>
        <p className="text-sm font-bold text-maroon-900 truncate">
          {colourName}
        </p>
        <p className="text-xs font-mono text-charcoal-500 uppercase">
          {safeHex}
        </p>
        {notes ? (
          <p className="text-[11px] text-charcoal-500 truncate mt-0.5">
            {notes}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function ColourSwatchStrip({
  bodyName,
  bodyHex,
  borderName,
  borderHex,
  palluName,
  palluHex,
  additionalThreads = [],
  size = "lg",
  className,
}: ColourSwatchStripProps) {
  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-3 gap-2.5", className)}>
      <ColourSwatchTile
        label="Main Body"
        colourName={bodyName}
        hex={bodyHex}
        size={size}
      />
      <ColourSwatchTile
        label="Border"
        colourName={borderName}
        hex={borderHex}
        size={size}
      />
      <ColourSwatchTile
        label="Pallu"
        colourName={palluName}
        hex={palluHex}
        size={size}
      />
      {additionalThreads.map((thread, idx) => (
        <ColourSwatchTile
          key={`${thread.name}-${idx}`}
          label={`Extra Thread ${idx + 1}`}
          colourName={thread.name}
          hex={thread.hex}
          notes={thread.notes}
          size={size}
        />
      ))}
    </div>
  );
}
