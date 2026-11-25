import Link from "next/link";
import { Container } from "./ui/Container";
import { Wordmark } from "./Wordmark";
import { TMDB_NOTICE, TmdbLogo } from "./TmdbLogo";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/discover", label: "Discover" },
      { href: "/discover?sort=rated", label: "Highest rated" },
      { href: "/search?type=people", label: "Find people" },
    ],
  },
  {
    title: "CineMatch",
    links: [
      { href: "/about", label: "About" },
      { href: "/about#algorithms", label: "How it works" },
      { href: "/signup", label: "Create an account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-32 border-t border-line">
      <Container className="grid gap-12 py-16 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Wordmark className="text-2xl" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            A film diary that learns your taste, and finds the people who share it.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="eyebrow mb-4">{col.title}</p>
            <ul className="space-y-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-col gap-4 py-6 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CineMatch · A non-commercial portfolio project</p>
          <div className="flex items-center gap-3">
            <a
              href="https://www.themoviedb.org"
              target="_blank"
              rel="noreferrer"
              aria-label="The Movie Database (TMDB)"
              className="shrink-0"
            >
              <TmdbLogo className="h-2.5 w-auto opacity-80 transition-opacity hover:opacity-100" />
            </a>
            <p className="max-w-md leading-relaxed">{TMDB_NOTICE}</p>
          </div>
        </Container>
      </div>
    </footer>
  );
}
