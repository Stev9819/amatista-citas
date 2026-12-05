import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-amethyst/50 focus-visible:ring-offset-2 focus-visible:ring-offset-cream";

export function PrimaryButton({
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full bg-plum px-5 text-sm font-semibold text-cream transition hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40 ${focus} ${className}`}
    />
  );
}

export function SecondaryButton({
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-paper px-5 text-sm font-semibold text-ink transition hover:border-amethyst disabled:cursor-not-allowed disabled:opacity-40 ${focus} ${className}`}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && !error ? (
        <span className="mt-1.5 block text-xs text-ink/55">{hint}</span>
      ) : null}
      {error ? (
        <span role="alert" className="mt-1.5 block text-xs text-blush">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function TextInput({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`h-12 w-full rounded-2xl border border-line bg-paper px-4 text-base outline-none transition placeholder:text-ink/35 focus:border-amethyst ${className}`}
    />
  );
}
