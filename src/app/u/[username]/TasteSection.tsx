import { DivergingBars } from "@/components/charts/DivergingBars";
import { Columns } from "@/components/charts/Columns";
import { getTasteView } from "@/server/services/taste";
import { MIN_FILMS_FOR_TASTE } from "@/algorithms/taste";

type Aff = { key: string; name: string; affinity: number; count: number };

/**
 * The cinematic taste portrait: a one-line headline, traits, a genre spectrum
 * (diverging bars), recurring themes, eras and the rating curve. Access is checked
 * inside getTasteView.
 */
export async function TasteSection({
  username,
  viewerId,
}: {
  username: string;
  viewerId: string | null;
}) {
  const { summary, stats } = await getTasteView(username, viewerId);
  const top = summary.top as Record<string, Aff[]>;

  if (!summary.sufficient) {
    return (
      <section className="rounded-card border border-dashed border-line p-8">
        <p className="eyebrow mb-2">Taste profile</p>
        <p className="font-display text-xl">Still developing</p>
        <p className="mt-2 text-sm text-muted">
          A taste portrait appears after {MIN_FILMS_FOR_TASTE} films ({stats.films} so far). Ratings
          make it sharper.
        </p>
      </section>
    );
  }

  const genreRows = [...top.genre, ...summary.dislikes]
    .sort((a, b) => b.affinity - a.affinity)
    .map((a) => ({
      label: a.name,
      value: a.affinity,
      detail: `${a.name}: ${a.affinity > 0 ? "above" : "below"} their average across ${a.count} films`,
    }));

  return (
    <section aria-labelledby="taste-heading" className="space-y-12">
      <div className="max-w-3xl">
        <p className="eyebrow mb-4">Taste profile</p>
        <h2 id="taste-heading" className="font-display text-display-md text-balance italic">
          {summary.headline ?? "An eclectic eye"}
          <span className="text-accent">.</span>
        </h2>
        {summary.traits.length > 0 && (
          <ul className="mt-6 grid gap-x-8 gap-y-2 text-sm text-muted sm:grid-cols-2">
            {summary.traits.map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-2 h-px w-4 shrink-0 bg-accent" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-card border border-line bg-line">
        <Stat label="Films" value={stats.films.toLocaleString()} />
        <Stat label="Hours" value={stats.hours.toLocaleString()} />
        <Stat
          label="Average rating"
          value={stats.meanRating !== null ? `${(stats.meanRating / 2).toFixed(1)}★` : "–"}
        />
      </dl>

      <div className="grid gap-12 lg:grid-cols-2">
        {genreRows.length > 0 && (
          <div>
            <p className="eyebrow mb-1">Genre spectrum</p>
            <p className="mb-5 text-xs text-subtle">
              Rated relative to their own average, not just how often watched.
            </p>
            <DivergingBars
              rows={genreRows}
              caption="Genre affinity relative to the user's average rating"
            />
          </div>
        )}
        <div>
          <p className="eyebrow mb-1">Rating curve</p>
          <p className="mb-5 text-xs text-subtle">
            How their {stats.rated.toLocaleString()} ratings spread across the stars.
          </p>
          <Columns
            caption="Number of ratings per half-star"
            labelEvery={2}
            data={stats.ratingHistogram.map((n, i) => ({
              label: `${(i + 1) / 2}★`,
              value: n,
              detail: `${(i + 1) / 2} stars: ${n} films`,
            }))}
          />
        </div>
      </div>

      <div className="grid gap-12 lg:grid-cols-2">
        {stats.decades.length > 0 && (
          <div>
            <p className="eyebrow mb-1">Eras</p>
            <p className="mb-5 text-xs text-subtle">Films watched by decade of release.</p>
            <Columns
              caption="Films watched per decade of release"
              data={stats.decades.map((d) => ({
                label: `’${String(d.decade).slice(2)}`,
                value: d.films,
                detail: `${d.decade}s: ${d.films} films${d.meanRating !== null ? `, average ${(d.meanRating / 2).toFixed(1)}★` : ""}`,
              }))}
            />
          </div>
        )}
        {top.keyword.length > 0 && (
          <div>
            <p className="eyebrow mb-1">Recurring themes</p>
            <p className="mb-5 text-xs text-subtle">
              Subjects that show up in the films they rate highest.
            </p>
            <ul className="flex flex-wrap gap-2">
              {top.keyword.map((k, i) => (
                <li
                  key={k.key}
                  className={
                    i < 3
                      ? "rounded-full border border-accent/50 px-3.5 py-1.5 font-display text-base text-ink"
                      : "rounded-full border border-line px-3 py-1 text-sm text-muted"
                  }
                >
                  {k.name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {(top.director.length > 0 || top.actor.length > 0) && (
        <div className="grid gap-10 sm:grid-cols-2">
          <RankedList title="Directors they rate highest" items={top.director} />
          <RankedList title="Actors they follow" items={top.actor} />
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-stage px-5 py-6">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-2 font-display text-display-md leading-none tabular-nums">{value}</dd>
    </div>
  );
}

function RankedList({ title, items }: { title: string; items: Aff[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="eyebrow mb-4">{title}</p>
      <ol className="space-y-2">
        {items.map((a, i) => (
          <li key={a.key} className="flex items-baseline gap-4 border-b border-line pb-2">
            <span className="w-5 font-display text-sm text-accent tabular-nums">{i + 1}</span>
            <span className="font-display text-lg">{a.name}</span>
            <span className="ml-auto text-xs text-subtle">{a.count} films</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
