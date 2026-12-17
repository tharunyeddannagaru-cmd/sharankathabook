import * as React from "react";
import { cn } from "@/lib/utils";

const fieldBaseClass =
  "w-full rounded-xl border border-gold-500/45 bg-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-500/70 focus:outline-none focus:ring-2 focus:ring-maroon-700/25 focus:border-maroon-700 disabled:bg-ivory-200 disabled:cursor-not-allowed";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        {label ? (
          <label
            htmlFor={fieldId}
            className="block text-xs font-semibold uppercase tracking-wide text-maroon-900"
          >
            {label}
          </label>
        ) : null}
        <input
          id={fieldId}
          ref={ref}
          className={cn(
            fieldBaseClass,
            error && "border-red-600 focus:border-red-600 focus:ring-red-600/20",
            className
          )}
          {...props}
        />
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        {label ? (
          <label
            htmlFor={fieldId}
            className="block text-xs font-semibold uppercase tracking-wide text-maroon-900"
          >
            {label}
          </label>
        ) : null}
        <textarea
          id={fieldId}
          ref={ref}
          className={cn(
            fieldBaseClass,
            "min-h-[92px] resize-y",
            error && "border-red-600 focus:border-red-600 focus:ring-red-600/20",
            className
          )}
          {...props}
        />
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        {label ? (
          <label
            htmlFor={fieldId}
            className="block text-xs font-semibold uppercase tracking-wide text-maroon-900"
          >
            {label}
          </label>
        ) : null}
        <select
          id={fieldId}
          ref={ref}
          className={cn(
            fieldBaseClass,
            error && "border-red-600 focus:border-red-600 focus:ring-red-600/20",
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error ? <p className="text-xs text-red-700">{error}</p> : null}
      </div>
    );
  }
);
Select.displayName = "Select";
