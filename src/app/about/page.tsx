import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { TMDB_NOTICE, TmdbLogo } from "@/components/TmdbLogo";

export const metadata: Metadata = {
  title: "About",
  description: "How CineMatch reads your taste, recommends films and measures taste compatibility.",
};

const STEPS = [
  {
    n: "01",
    title: "Your taste, relative to you",
    body: "A 7 from someone who rarely gives more than a 5 is high praise; from someone who rates everything 9, it's lukewarm. CineMatch judges every rating against your own average, then looks for the genres, themes, directors, actors and decades you consistently rate above it. One film is never enough to define you: a pattern needs several ratings before it counts.",
  },
  {
    n: "02",
    title: "Recommendations with reasons",
    body: "Films you haven't seen are scored by how closely they match that portrait, with a small nudge toward well-regarded films. Each one comes with its reasons, like the films of yours it resembles or the director you rate highly, and no director gets to fill the whole list.",
  },
  {
    n: "03",
    title: "Honest taste matches",
    body: "Two people are compared on how similarly they rate films they've both seen, plus their genre, people and overall taste. With only a handful of shared films the score is pulled toward 50% and shown as a range, and with too few it isn't shown at all. Private profiles are never compared unless you're an approved follower.",
  },
];

export default function AboutPage() {
  return (
    <Container className="max-w-4xl py-20 sm:py-28">
      <p className="eyebrow mb-5 text-accent">About</p>
      <h1 className="font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.98] tracking-[-0.025em] text-balance">
        A film diary that pays attention.
      </h1>
      <p className="mt-8 max-w-2xl text-lg leading-relaxed text-muted">
        CineMatch is a non-commercial portfolio project. Everything it knows about your taste comes
        from your own ratings, read by small algorithms written for this app and documented in the
        open. No external AI service ever sees your data.
      </p>

      <section id="algorithms" className="mt-24 scroll-mt-24">
        <p className="eyebrow mb-10">How it works</p>
        <ol className="space-y-14">
          {STEPS.map((s) => (
            <li key={s.n} className="grid gap-4 sm:grid-cols-[5rem_1fr]">
              <span className="font-display text-3xl text-accent tabular-nums">{s.n}</span>
              <div>
                <h2 className="font-display text-display-sm">{s.title}</h2>
                <p className="mt-3 max-w-2xl leading-relaxed text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-24 border-t border-line pt-10">
        <p className="eyebrow mb-5">Film data</p>
        <a
          href="https://www.themoviedb.org"
          target="_blank"
          rel="noreferrer"
          className="inline-block"
        >
          <TmdbLogo className="h-5 w-auto" />
        </a>
        <p className="mt-4 max-w-xl text-sm text-muted">{TMDB_NOTICE}</p>
      </section>
    </Container>
  );
}
