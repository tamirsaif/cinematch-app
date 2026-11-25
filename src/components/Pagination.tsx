import Link from "next/link";
import { cn } from "@/lib/cn";

export function Pagination({
  page,
  totalPages,
  href,
}: {
  page: number;
  totalPages: number;
  href: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const linkCls =
    "rounded-md border border-line px-4 py-2 text-sm text-muted hover:border-line-strong hover:text-ink";
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-3">
      {page > 1 ? (
        <Link className={linkCls} href={href(page - 1)} rel="prev">
          ← Previous
        </Link>
      ) : (
        <span className={cn(linkCls, "opacity-40")}>← Previous</span>
      )}
      <span className="px-2 text-sm text-subtle tabular-nums">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link className={linkCls} href={href(page + 1)} rel="next">
          Next →
        </Link>
      ) : (
        <span className={cn(linkCls, "opacity-40")}>Next →</span>
      )}
    </nav>
  );
}
