import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { TMDB_NOTICE, TmdbLogo } from "@/components/TmdbLogo";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <Container className="max-w-3xl py-20">
      <p className="eyebrow mb-4">About</p>
      <h1 className="font-display text-display-lg">A social film diary built around taste.</h1>
      <div className="mt-8 space-y-5 leading-relaxed text-muted">
        <p>
          CineMatch is a non-commercial portfolio project. Everything it knows about your taste
          comes from your own ratings, analysed by small, readable algorithms written for this app.
          No external AI service sees your data.
        </p>
        <p>
          Recommendations are content-based: they compare unseen films with the genres, themes,
          directors and actors you rate above your own average. Taste compatibility compares two
          people&rsquo;s ratings and preferences and shows how confident it is.
        </p>
      </div>
      <section className="mt-14 border-t border-line pt-8">
        <h2 className="eyebrow mb-4">Film data</h2>
        <a
          href="https://www.themoviedb.org"
          target="_blank"
          rel="noreferrer"
          className="inline-block"
        >
          <TmdbLogo className="h-5 w-auto" />
        </a>
        <p className="mt-4 text-sm text-muted">{TMDB_NOTICE}</p>
      </section>
    </Container>
  );
}
