"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "./ui/Avatar";
import { cn } from "@/lib/cn";

type Viewer = { username: string; displayName: string; avatarUrl: string | null };

/**
 * Avatar menu. Closes on outside click, Esc and navigation. On phones it also carries
 * the primary nav links that don't fit in the header.
 */
export function AccountDropdown({
  viewer,
  requests,
  signOutAction,
}: {
  viewer: Viewer;
  requests: number;
  signOutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close when the route changes (adjusting state during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex items-center justify-between px-4 py-2 text-[0.8125rem] text-muted transition-colors hover:bg-surface-2 hover:text-ink";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative flex rounded-full transition-transform active:scale-95"
      >
        <Avatar name={viewer.displayName} seed={viewer.username} src={viewer.avatarUrl} size="sm" />
        {requests > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-accent ring-2 ring-stage"
            aria-hidden
          />
        )}
        <span className="sr-only">
          Account menu{requests > 0 ? `, ${requests} follow requests` : ""}
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-3 w-60 origin-top-right animate-palette-in overflow-hidden rounded-xl border border-line-strong bg-surface py-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]"
        >
          <div className="flex items-center gap-3 px-4 pt-2 pb-3">
            <Avatar
              name={viewer.displayName}
              seed={viewer.username}
              src={viewer.avatarUrl}
              size="md"
            />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">
                {viewer.displayName}
              </span>
              <span className="block truncate text-xs text-subtle">@{viewer.username}</span>
            </span>
          </div>
          <div className="border-t border-line pt-1.5 md:hidden">
            <Link role="menuitem" href="/home" className={item}>
              For you
            </Link>
            <Link role="menuitem" href="/discover" className={item}>
              Discover
            </Link>
          </div>
          <div className="border-t border-line pt-1.5 md:border-0 md:pt-0">
            <Link role="menuitem" href={`/u/${viewer.username}`} className={item}>
              Your profile
            </Link>
            <Link role="menuitem" href="/requests" className={item}>
              Follow requests
              {requests > 0 && (
                <span className="rounded-full bg-accent px-1.5 text-[0.6875rem] font-semibold text-accent-ink">
                  {requests}
                </span>
              )}
            </Link>
            <Link role="menuitem" href="/settings" className={item}>
              Settings
            </Link>
          </div>
          <form action={signOutAction} className="mt-1.5 border-t border-line pt-1.5">
            <button role="menuitem" type="submit" className={cn(item, "w-full text-left")}>
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
