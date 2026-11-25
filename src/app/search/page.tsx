import type { Metadata } from "next";
import Link from "next/link";
import { MovieCard, MovieGrid } from "@/components/MovieCard";
import { Pagination } from "@/components/Pagination";
import { UserRow } from "@/components/UserRow";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { searchMovies } from "@/server/tmdb/lists";
import { searchUsers } from "@/server/services/users";
import { cn } from "@/lib/cn";
import { LiveSearchField } from "./LiveSearchField";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100);
  const tab = sp.type === "people" ? "people" : "films";
  const page = Math.min(500, Math.max(1, Number(sp.page) || 1));
  const yearMatch =
    typeof sp.year === "string" && /^\d{4}$/.test(sp.year) ? Number(sp.year) : undefined;

  const href = (p: { type?: string; page?: number }) => {
    const u = new URLSearchParams({ q });
    if ((p.type ?? tab) === "people") u.set("type", "people");
    if (yearMatch && (p.type ?? tab) === "films") u.set("year", String(yearMatch));
    if (p.page && p.page > 1) u.set("page", String(p.page));
    return `/search?${u}`;
  };

  return (
    <Container className="py-14">
      <p className="eyebrow mb-4">Search</p>
      <LiveSearchField key={tab} initialQuery={q} initialYear={yearMatch} tab={tab} />

      <nav className="mt-8 flex gap-6 border-b border-line text-sm" aria-label="Search type">
        {(["films", "people"] as const).map((t) => (
          <Link
            key={t}
            href={href({ type: t })}
            aria-current={tab === t ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-3 capitalize",
              tab === t ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t}
          </Link>
        ))}
      </nav>

      <div className="mt-10">
        {q ? (
          tab === "films" ? (
            <FilmResults q={q} page={page} year={yearMatch} href={href} />
          ) : (
            <PeopleResults q={q} />
          )
        ) : (
          <EmptyState title="What are you looking for?">
            Start typing: results appear as you go. Switch to People to find friends.
          </EmptyState>
        )}
      </div>
    </Container>
  );
}

async function FilmResults({
  q,
  page,
  year,
  href,
}: {
  q: string;
  page: number;
  year?: number;
  href: (p: { page: number }) => string;
}) {
  const results = await searchMovies(q, page, year).catch(() => null);
  if (!results)
    return (
      <EmptyState title="Search is unavailable">
        We couldn&rsquo;t reach TMDB. Please try again.
      </EmptyState>
    );
  if (results.results.length === 0)
    return (
      <EmptyState title={`No films found for “${q}”`}>
        Check the spelling, or try the original title.
      </EmptyState>
    );
  return (
    <>
      <p className="mb-6 text-sm text-subtle">{results.totalResults.toLocaleString()} results</p>
      <MovieGrid>
        {results.results.map((m) => (
          <MovieCard key={m.tmdbId} movie={m} />
        ))}
      </MovieGrid>
      <Pagination
        page={results.page}
        totalPages={results.totalPages}
        href={(p) => href({ page: p })}
      />
    </>
  );
}

async function PeopleResults({ q }: { q: string }) {
  const users = await searchUsers(q);
  if (users.length === 0)
    return (
      <EmptyState title={`Nobody found for “${q}”`}>
        Usernames need at least two characters.
      </EmptyState>
    );
  return (
    <ul className="max-w-2xl divide-y divide-line">
      {users.map((u) => (
        <UserRow key={u.id} user={u} />
      ))}
    </ul>
  );
}
