import Link from "next/link";
import { cn } from "@/lib/cn";

/** The CineMatch wordmark: Fraunces italic "Cine" + roman "Match", with an amber dot. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("font-display text-[1.375rem] leading-none tracking-tight text-ink", className)}
      aria-label="CineMatch home"
    >
      <span className="italic">Cine</span>
      <span>Match</span>
      <span className="text-accent">.</span>
    </Link>
  );
}
