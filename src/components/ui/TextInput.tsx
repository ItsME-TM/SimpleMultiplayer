import type { InputHTMLAttributes } from "react";

export function TextInput({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={
        "w-full rounded-xl border border-line bg-page px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 " +
        `outline-none focus:border-accent ${className}`
      }
      {...rest}
    />
  );
}
