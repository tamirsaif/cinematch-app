import Link from "next/link";
import { Container } from "./ui/Container";
import { Wordmark } from "./Wordmark";
import { TMDB_NOTICE, TmdbLogo } from "./TmdbLogo";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <Container className="flex flex-col gap-6 py-10 text-sm text-subtle md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Wordmark className="text-lg" />
          <span className="hidden md:inline">A portfolio project about taste.</span>
        </div>
        <div className="flex items-center gap-4">
          <a
            href="https://www.themoviedb.org"
            target="_blank"
            rel="noreferrer"
            aria-label="The Movie Database (TMDB)"
          >
            <TmdbLogo className="h-3 w-auto" />
          </a>
          <p className="max-w-sm text-xs leading-relaxed">{TMDB_NOTICE}</p>
          <Link href="/about" className="text-xs underline-offset-4 hover:text-ink hover:underline">
            About
          </Link>
        </div>
      </Container>
    </footer>
  );
}
