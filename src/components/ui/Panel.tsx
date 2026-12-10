import type { ReactNode } from "react";

interface PanelProps {
  children: ReactNode;
  className?: string;
}

/** The standard card container used across the app. */
export function Panel({ children, className = "" }: PanelProps) {
  return <section className={`rounded-2xl border border-line bg-surface/80 p-4 shadow-xl sm:p-5 ${className}`}>{children}</section>;
}
