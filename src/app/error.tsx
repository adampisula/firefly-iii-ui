"use client";

import Link from "next/link";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="k-message" role="alert">
      <h1>This page did not load</h1>
      <p className="k-muted">
        Firefly III did not answer as expected. Nothing was changed. If this
        keeps happening, check that its server is running.
      </p>
      <div className="k-actions">
        <button
          className="k-btn k-btn--primary"
          onClick={() => reset()}
          type="button"
        >
          Try again
        </button>
        <Link className="k-btn" href="/">
          Go to the overview
        </Link>
      </div>
    </div>
  );
}
