import type { ComponentProps } from "react";

/** 16px text on phones: iOS Safari zooms the whole page into any input smaller than that. */
export function TextInput({ className = "", ...rest }: ComponentProps<"input">) {
  return (
    <input
      className={
        "w-full rounded-xl border border-line bg-page px-3.5 py-2.5 text-base text-ink placeholder:text-muted/60 sm:text-sm " +
        `outline-none focus:border-accent ${className}`
      }
      {...rest}
    />
  );
}
