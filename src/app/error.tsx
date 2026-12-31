"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

/**
 * Shown instead of a blank "Application error" page when part of a page breaks, for example a
 * game board that can no longer be downloaded because the site was updated while the app was
 * open. Reloading picks up the new version.
 */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      <p className="text-5xl" aria-hidden="true">
        🎲
      </p>
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="text-sm text-muted">The site may have just been updated. Reloading usually fixes it, and your room is still there.</p>
      <Button onClick={() => window.location.reload()}>Reload</Button>
      <Link href="/" className="text-sm text-accent underline">
        Back to all games
      </Link>
    </main>
  );
}
