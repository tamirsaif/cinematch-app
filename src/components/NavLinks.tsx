"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/discover", label: "Discover" },
  { href: "/home", label: "For you", signedIn: true },
];

/** Primary navigation with an active state that follows the current page. */
export function NavLinks({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 text-[0.8125rem] md:flex">
      {NAV.filter((n) => !n.signedIn || signedIn).map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-full px-3 py-1.5 transition-colors",
              active ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {item.label}
            {active && (
              <span className="absolute inset-x-3 -bottom-px h-px bg-accent" aria-hidden />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
