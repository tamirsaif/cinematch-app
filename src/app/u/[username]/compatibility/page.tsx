import Link from "next/link";
import { notFound } from "next/navigation";
import { RatingStars } from "@/components/RatingStars";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCompatibility } from "@/server/services/compatibility";
import { tabContext } from "../tab-access";

const pct = (x: number) => Math.round(x * 100);

export default async function CompatibilityPage({
  params,
}: PageProps<"/u/[username]/compatibility">) {
  const { username } = await params;
  const ctx = await tabContext(username, "canComputeCompatibility");
  if (!ctx) return null;
  if (!ctx.viewer) notFound();
  const r = await getCompatibility(ctx.viewer.id, username);
  const name = ctx.profile.displayName;

  if (r.status === "insufficient") {
    return (
      <EmptyState title="Not enough shared films yet">
        {r.need} You&rsquo;ve rated {r.ratedCounts[0]}, {name} has rated {r.ratedCounts[1]}, and you
        share {r.sharedCount}.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-14">
      <section className="grid gap-10 md:grid-cols-[auto_1fr] md:items-center">
        <div>
          <p className="eyebrow mb-3">You and {name}</p>
          <p className="font-display text-[clamp(4.5rem,12vw,8rem)] leading-none text-accent-strong tabular-nums">
            {pct(r.score)}
            <span className="text-[0.4em] text-muted">%</span>
          </p>
          <p className="mt-3 text-sm text-muted">
            <span className="capitalize">{r.confidenceLabel}</span> confidence · likely between{" "}
            {pct(r.range[0])}% and {pct(r.range[1])}%
          </p>
        </div>
        <div className="space-y-4 md:border-l md:border-line md:pl-10">
          {r.similarities.length > 0 && (
            <Bullets title="What you share" items={r.similarities} tone="accent" />
          )}
          {r.differences.length > 0 && (
            <Bullets title="Where you differ" items={r.differences} tone="cool" />
          )}
        </div>
      </section>

      <section>
        <p className="eyebrow mb-5">How it&rsquo;s calculated</p>
        <ul className="space-y-5">
          {r.components.map((c) => (
            <li
              key={c.key}
              className="grid gap-2 sm:grid-cols-[12rem_1fr_3rem] sm:items-center sm:gap-6"
            >
              <span className="text-sm">
                {c.label}
                <span className="ml-2 text-xs text-subtle">{pct(c.weight)}% of score</span>
              </span>
              <span className="block">
                <span className="block h-2.5 rounded-r-[4px] bg-surface-2" aria-hidden>
                  <span
                    className="block h-full rounded-r-[4px] bg-accent"
                    style={{ width: `${pct(c.score)}%` }}
                  />
                </span>
                <span className="mt-1.5 block text-xs text-muted">{c.explanation}</span>
              </span>
              <span className="text-right text-sm text-muted tabular-nums">{pct(c.score)}%</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-2xl text-xs leading-relaxed text-subtle">
          With fewer shared films the score is pulled toward 50% and the range widens. Based on{" "}
          {r.sharedCount} films you&rsquo;ve both rated.{" "}
          <Link href="/about#algorithms" className="underline underline-offset-2 hover:text-ink">
            How compatibility works
          </Link>
        </p>
      </section>

      <div className="grid gap-12 md:grid-cols-2">
        {r.sharedFavorites.length > 0 && (
          <FilmList title="You both loved" films={r.sharedFavorites} name={name} />
        )}
        {r.splitFilms.length > 0 && (
          <FilmList title="Where you split" films={r.splitFilms} name={name} />
        )}
      </div>
    </div>
  );
}

function Bullets({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "accent" | "cool";
}) {
  return (
    <div>
      <p className="eyebrow mb-2">{title}</p>
      <ul className="space-y-1.5">
        {items.map((t) => (
          <li key={t} className="flex gap-3 text-ink/90">
            <span
              className={`mt-2.5 size-1.5 shrink-0 rounded-full ${tone === "accent" ? "bg-accent" : "bg-cool"}`}
              aria-hidden
            />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilmList({
  title,
  films,
  name,
}: {
  title: string;
  films: { movieId: number; title: string; a: number; b: number }[];
  name: string;
}) {
  return (
    <section>
      <p className="eyebrow mb-4">{title}</p>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-subtle">
          <tr>
            <th className="pb-2 font-normal">Film</th>
            <th className="pb-2 font-normal">You</th>
            <th className="pb-2 font-normal">{name}</th>
          </tr>
        </thead>
        <tbody>
          {films.map((f) => (
            <tr key={f.movieId} className="border-t border-line">
              <td className="py-2.5 pr-3">
                <Link
                  href={`/movies/${f.movieId}`}
                  className="font-display text-base hover:text-accent-strong"
                >
                  {f.title}
                </Link>
              </td>
              <td className="py-2.5 pr-3">
                <RatingStars rating={f.a} size={11} />
              </td>
              <td className="py-2.5">
                <RatingStars rating={f.b} size={11} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
