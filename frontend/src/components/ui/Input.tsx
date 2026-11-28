import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  hint?: string;
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, trailing, className = "", id, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.04em] text-muted"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={[
            "h-10 w-full rounded-lg border bg-surface px-3 text-[13px] text-ink placeholder:text-muted/70",
            "transition-shadow focus:outline-none focus:ring-2",
            error
              ? "border-bad focus:border-bad focus:ring-bad/20"
              : "border-line focus:border-accent focus:ring-accent/20",
            trailing ? "pr-10" : "",
            className,
          ].join(" ")}
          {...rest}
        />
        {trailing && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1 text-[11.5px] font-medium text-bad">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1 text-[11.5px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
