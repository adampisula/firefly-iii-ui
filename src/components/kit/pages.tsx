import Link from "next/link";
import { one } from "@/lib/page-context";

/** Newer and Older, keeping whatever else is in the address. */
export function Pages({
  path,
  params,
  page,
  pages,
  words = ["Newer", "Older"],
}: {
  path: string;
  params: Record<string, string | string[] | undefined>;
  page: number;
  pages: number;
  words?: readonly [string, string];
}) {
  if (pages <= 1) return null;
  const href = (target: number) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      const single = one(value);
      if (single && key !== "page") next.set(key, single);
    }
    if (target > 1) next.set("page", String(target));
    return `${path}?${next}`;
  };
  return (
    <nav className="k-pages" aria-label="Pages">
      {page > 1 ? (
        <Link className="k-btn" href={href(page - 1)}>
          {words[0]}
        </Link>
      ) : (
        <span />
      )}
      <span className="k-muted">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link className="k-btn" href={href(page + 1)}>
          {words[1]}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function pageNumber(value: string | string[] | undefined): number {
  return Math.max(1, Number.parseInt(one(value) ?? "1", 10) || 1);
}
