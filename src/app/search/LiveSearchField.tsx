"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/**
 * The search page field. Results follow your typing: after a short pause (250ms) the URL
 * updates in a transition, so the previous results stay on screen (no flash) until the
 * new ones are ready, and the spinner shows it's working. Enter still works, and the URL
 * stays shareable.
 */
export function LiveSearchField({
  initialQuery,
  initialYear,
  tab,
}: {
  initialQuery: string;
  initialYear?: number;
  tab: "films" | "people";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(initialQuery);
  const [year, setYear] = useState(initialYear ? String(initialYear) : "");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (tab === "people") params.set("type", "people");
      if (tab === "films" && /^\d{4}$/.test(year)) params.set("year", year);
      startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
    }, 250);
    return () => clearTimeout(t);
  }, [query, year, tab, router, pathname]);

  return (
    <form role="search" action="/search" className="max-w-3xl" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="q" className="sr-only">
        Search
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <svg
            className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-subtle"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="q"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus={!initialQuery}
            autoComplete="off"
            spellCheck={false}
            placeholder={
              tab === "people" ? "Find people by name or @username" : "Search films by title"
            }
            className="field h-16 rounded-full pr-12 pl-14 font-display text-xl sm:text-2xl"
          />
          {pending && (
            <span
              className="absolute top-1/2 right-5 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-line-strong border-t-accent"
              aria-label="Updating results"
            />
          )}
        </div>
        {tab === "films" && (
          <input
            name="year"
            value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            placeholder="Year"
            aria-label="Release year (optional)"
            className="field h-16 w-24 rounded-full text-center"
          />
        )}
      </div>
    </form>
  );
}
