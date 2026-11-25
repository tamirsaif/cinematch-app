"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { cn } from "@/lib/cn";

export function ProfileTabs({
  username,
  showWatchlist,
}: {
  username: string;
  showWatchlist: boolean;
}) {
  const segment = useSelectedLayoutSegment();
  const tabs = [
    { seg: null, label: "Overview" },
    { seg: "films", label: "Films" },
    { seg: "reviews", label: "Reviews" },
    ...(showWatchlist ? [{ seg: "watchlist", label: "Watchlist" }] : []),
  ];
  return (
    <nav aria-label="Profile sections" className="mt-10 -mb-px flex gap-6 overflow-x-auto text-sm">
      {tabs.map((t) => {
        const active = segment === t.seg;
        return (
          <Link
            key={t.label}
            href={`/u/${username}${t.seg ? `/${t.seg}` : ""}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "border-b-2 pb-3 whitespace-nowrap",
              active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
