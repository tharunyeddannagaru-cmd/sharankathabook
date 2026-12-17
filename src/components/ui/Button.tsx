import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "gold" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg" | "xl";
  fullWidth?: boolean;
}

const variantStyles: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-maroon-700 text-ivory-50 border border-gold-500/50 hover:bg-maroon-800 active:bg-maroon-900 shadow-sm",
  gold:
    "bg-gold-500 text-maroon-950 border border-gold-700/40 hover:bg-gold-400 active:bg-gold-600 font-semibold shadow-sm",
  secondary:
    "bg-ivory-50 text-maroon-900 border border-gold-500/50 hover:bg-ivory-200 active:bg-ivory-300",
  ghost:
    "bg-transparent text-maroon-800 hover:bg-maroon-100/70 active:bg-maroon-100",
  danger:
    "bg-red-700 text-white border border-red-800 hover:bg-red-800 active:bg-red-900 shadow-sm",
  success:
    "bg-emerald-700 text-white border border-emerald-800 hover:bg-emerald-800 active:bg-emerald-900 shadow-sm",
};

const sizeStyles: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-6 text-base rounded-xl gap-2",
  xl: "h-14 px-6 text-base sm:text-lg rounded-2xl gap-2.5 font-semibold",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      fullWidth = false,
      type = "button",
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-2 focus-visible:ring-offset-ivory-100 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && "w-full",
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
