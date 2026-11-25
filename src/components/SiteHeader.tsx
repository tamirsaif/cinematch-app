import Link from "next/link";
import { Container } from "./ui/Container";
import { Wordmark } from "./Wordmark";

const NAV = [
  { href: "/discover", label: "Discover" },
  { href: "/search", label: "Search" },
];

export function SiteHeader({ account }: { account?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-stage/90 backdrop-blur-sm">
      <Container className="flex h-16 items-center gap-8">
        <Wordmark />
        <nav aria-label="Main" className="flex items-center gap-1 text-sm">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">{account}</div>
      </Container>
    </header>
  );
}
