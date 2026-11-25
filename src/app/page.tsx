import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { Poster } from "@/components/Poster";
import { DivergingBars } from "@/components/charts/DivergingBars";
import { getSessionUser } from "@/server/auth/session";
import { getPosterWall, getShowcase } from "@/server/services/showcase";
import { posterUrl } from "@/lib/images";
import { cn } from "@/lib/cn";

/**
 * Landing page. Signed-in people go straight to their feed; everyone else gets a slow
 * wall of this week's posters, then three live previews of what CineMatch does, each
 * computed by the real algorithms from public demo profiles.
 */
export default async function LandingPage() {
  if (await getSessionUser()) redirect("/home");
  const [wall, showcase] = await Promise.all([getPosterWall(), getShowcase()]);

  return (
    <div className="-mt-16 overflow-x-clip">
      <Hero posters={wall} />

      {showcase && (
        <div className="space-y-32 py-32 sm:space-y-44 sm:py-44">
          <Feature
            index="01"
            eyebrow="Taste portrait"
            title="Your taste, put into words."
            body="Rate what you watch and CineMatch reads the pattern: the genres you rate above your own average, the directors you keep returning to, the themes that run through your favourites. Not how much you watch: what you love."
          >
            <PortraitCard portrait={showcase.portrait} />
          </Feature>

          <Feature
            index="02"
            flip
            eyebrow="Recommendations"
            title="Suggestions that show their working."
            body="Every recommendation says why it's there, built from your own ratings by an algorithm you can read, not a black box. Films you've seen never come back."
          >
            <RecsCard recs={showcase.recommendations} owner={showcase.portrait.user.displayName} />
          </Feature>

          {showcase.match && (
            <Feature
              index="03"
              eyebrow="Taste match"
              title="Find the people who see it too."
              body="Compare your taste with anyone you can follow. The score comes with a confidence range, and with too few shared films it simply says so, instead of inventing a number."
            >
              <MatchCard match={showcase.match} />
            </Feature>
          )}
        </div>
      )}

      <ClosingCta posters={wall.slice(0, 12)} />
    </div>
  );
}

// ─── Hero ───────────────────────────────────────────────────────────────────

function Hero({ posters }: { posters: { tmdbId: number; title: string; posterPath: string }[] }) {
  const rows = [posters.slice(0, 12), posters.slice(12, 24), posters.slice(24, 36)].filter(
    (r) => r.length >= 6,
  );
  return (
    <section className="relative isolate flex min-h-[92svh] items-center overflow-hidden pt-16">
      {/* The poster wall: three rows drifting in opposite directions. Each row is rendered
          twice so the loop is seamless; it stops for prefers-reduced-motion. */}
      <div
        className="absolute inset-0 -z-20 flex scale-[1.15] -rotate-[4deg] flex-col justify-center gap-4 opacity-45"
        aria-hidden
      >
        {rows.map((row, i) => (
          <div
            key={i}
            className={cn("flex w-max gap-4", i % 2 ? "animate-drift-right" : "animate-drift-left")}
          >
            {[...row, ...row].map((p, j) => (
              <div
                key={`${p.tmdbId}-${j}`}
                className="skeleton relative aspect-[2/3] w-[clamp(7rem,11vw,10.5rem)] shrink-0 overflow-hidden rounded-card"
              >
                <Image
                  src={posterUrl(p.posterPath, "w342")!}
                  alt=""
                  fill
                  sizes="170px"
                  className="object-cover"
                  priority={i === 0 && j < 6}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
      {/* Vignette: darkest where the text sits, posters glowing at the edges. */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_60%_at_30%_50%,var(--color-stage)_10%,color-mix(in_oklab,var(--color-stage)_70%,transparent)_55%,transparent_100%)]" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-stage to-transparent" />
      <div className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-stage to-transparent" />

      <Container>
        <div className="max-w-3xl">
          <p className="eyebrow mb-6 animate-fade-up text-accent">
            A film diary that learns your taste
          </p>
          <h1 className="animate-fade-up font-display text-[clamp(3rem,7.5vw,6.75rem)] leading-[0.92] tracking-[-0.03em] text-balance [animation-delay:80ms]">
            Find the films you&rsquo;ll love, and the people who{" "}
            <em className="text-accent">see&nbsp;it&nbsp;too</em>.
          </h1>
          <p className="mt-8 max-w-xl animate-fade-up text-lg leading-relaxed text-ink/75 [animation-delay:160ms]">
            Log what you watch. CineMatch turns your ratings into a portrait of your taste,
            recommends what to watch next, and shows you who shares your eye.
          </p>
          <div className="mt-10 flex animate-fade-up flex-wrap items-center gap-3 [animation-delay:240ms]">
            <LinkButton href="/signup" size="lg" className="rounded-full px-7">
              Start your diary
            </LinkButton>
            <LinkButton
              href="/discover"
              size="lg"
              variant="secondary"
              className="rounded-full border-white/15 bg-black/30 px-6 backdrop-blur-sm"
            >
              Explore films →
            </LinkButton>
          </div>
          <p className="mt-8 animate-fade-up text-xs text-subtle [animation-delay:320ms]">
            Free · No ads · Your data never leaves CineMatch
          </p>
        </div>
      </Container>
    </section>
  );
}

// ─── Feature rows ───────────────────────────────────────────────────────────

function Feature({
  index,
  eyebrow,
  title,
  body,
  flip,
  children,
}: {
  index: string;
  eyebrow: string;
  title: string;
  body: string;
  flip?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Container>
      <section
        className={cn(
          "grid items-center gap-12 lg:gap-20",
          // The preview always gets the wide column, whichever side it's on.
          flip
            ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
            : "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]",
        )}
      >
        <div className={cn("max-w-md", flip && "lg:order-2")}>
          <p className="mb-5 flex items-center gap-3 text-xs text-subtle">
            <span className="font-display text-sm text-accent tabular-nums">{index}</span>
            <span className="h-px w-8 bg-line-strong" />
            <span className="eyebrow">{eyebrow}</span>
          </p>
          <h2 className="font-display text-display-lg text-balance">{title}</h2>
          <p className="mt-6 leading-relaxed text-muted">{body}</p>
        </div>
        <div className={cn(flip && "lg:order-1")}>{children}</div>
      </section>
    </Container>
  );
}

/** The frame all three previews share: a raised card with a hairline and a soft glow. */
function Frame({
  children,
  className,
  label,
}: {
  children: React.ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <figure
      className={cn(
        "relative rounded-2xl border border-line bg-surface/70 p-6 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)] sm:p-9",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -inset-px -z-10 rounded-2xl bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--color-accent)_14%,transparent),transparent_60%)]"
        aria-hidden
      />
      {children}
      <figcaption className="mt-8 border-t border-line pt-4 text-xs text-subtle">
        {label}
      </figcaption>
    </figure>
  );
}

type Showcase = NonNullable<Awaited<ReturnType<typeof getShowcase>>>;

function PortraitCard({ portrait }: { portrait: Showcase["portrait"] }) {
  return (
    <Frame label={`Live from @${portrait.user.username}'s profile · ${portrait.films} films`}>
      <div className="flex items-center gap-3">
        <Avatar
          name={portrait.user.displayName}
          seed={portrait.user.username}
          src={portrait.user.avatarUrl}
          size="sm"
        />
        <span className="text-sm text-muted">{portrait.user.displayName}</span>
      </div>
      <p className="mt-6 font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.08] text-balance italic">
        {portrait.headline ?? "An eclectic eye"}
        <span className="text-accent">.</span>
      </p>
      {portrait.traits.length > 0 && (
        <ul className="mt-5 space-y-1.5 text-sm text-muted">
          {portrait.traits.map((t) => (
            <li key={t} className="flex gap-3">
              <span className="mt-2.5 h-px w-4 shrink-0 bg-accent" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      )}
      {portrait.genres.length > 0 && (
        <div className="mt-8">
          <DivergingBars
            rows={portrait.genres}
            caption="Genre affinity relative to their own average"
          />
        </div>
      )}
    </Frame>
  );
}

function RecsCard({ recs, owner }: { recs: Showcase["recommendations"]; owner: string }) {
  return (
    <Frame label={`Picked for ${owner} by the CineMatch recommender`}>
      <div className="grid gap-6 sm:grid-cols-3">
        {recs.map((r) => (
          <Link key={r.tmdbId} href={`/movies/${r.tmdbId}`} className="group block">
            <Poster
              path={r.posterPath}
              title={r.title}
              sizes="(min-width: 640px) 200px, 60vw"
              className="transition-transform duration-500 ease-cinema group-hover:-translate-y-1"
            />
            <p className="mt-3 font-display text-lg leading-tight group-hover:text-accent-strong">
              {r.title}
            </p>
            <ul className="mt-2 space-y-1 text-xs leading-snug text-muted">
              {r.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </Link>
        ))}
      </div>
    </Frame>
  );
}

function MatchCard({ match }: { match: NonNullable<Showcase["match"]> }) {
  const pct = (x: number) => Math.round(x * 100);
  return (
    <Frame
      label={`A real comparison of @${match.a.username} and @${match.b.username}, from ${match.sharedCount} films they've both rated`}
    >
      <div className="flex items-center justify-between gap-6">
        <div className="flex -space-x-3">
          <Avatar
            name={match.a.displayName}
            seed={match.a.username}
            src={match.a.avatarUrl}
            size="lg"
            className="ring-4 ring-surface"
          />
          <Avatar
            name={match.b.displayName}
            seed={match.b.username}
            src={match.b.avatarUrl}
            size="lg"
            className="ring-4 ring-surface"
          />
        </div>
        <div className="text-right">
          <p className="font-display text-[clamp(3.5rem,8vw,5.5rem)] leading-none text-accent-strong tabular-nums">
            {pct(match.score)}
            <span className="text-[0.4em] text-muted">%</span>
          </p>
          <p className="mt-2 text-xs text-muted">
            <span className="capitalize">{match.confidenceLabel}</span> confidence ·{" "}
            {pct(match.range[0])}–{pct(match.range[1])}
          </p>
        </div>
      </div>
      {/* The confidence band, drawn on a 0–100 track. */}
      <div className="relative mt-8 h-1.5 rounded-full bg-surface-3" aria-hidden>
        <span
          className="absolute inset-y-0 rounded-full bg-accent/35"
          style={{
            left: `${pct(match.range[0])}%`,
            width: `${pct(match.range[1]) - pct(match.range[0])}%`,
          }}
        />
        <span
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-4 ring-surface"
          style={{ left: `${pct(match.score)}%` }}
        />
      </div>
      <ul className="mt-8 space-y-2 text-sm">
        {match.similarities.map((s) => (
          <li key={s} className="flex gap-3 text-ink/90">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
            {s}
          </li>
        ))}
        {match.differences.map((s) => (
          <li key={s} className="flex gap-3 text-ink/90">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-cool" aria-hidden />
            {s}
          </li>
        ))}
      </ul>
    </Frame>
  );
}

// ─── Closing call to action ─────────────────────────────────────────────────

function ClosingCta({
  posters,
}: {
  posters: { tmdbId: number; title: string; posterPath: string }[];
}) {
  return (
    <section className="relative isolate overflow-hidden border-t border-line py-32 text-center">
      <div
        className="absolute inset-0 -z-10 flex items-center justify-center gap-3 opacity-20 blur-[2px]"
        aria-hidden
      >
        {posters.map((p) => (
          <div
            key={p.tmdbId}
            className="relative aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-card"
          >
            <Image
              src={posterUrl(p.posterPath, "w185")!}
              alt=""
              fill
              sizes="128px"
              className="object-cover"
            />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,var(--color-stage)_25%,transparent_90%)]" />
      <Container>
        <h2 className="mx-auto max-w-2xl font-display text-display-lg text-balance">
          Your next favourite film is already out there.
        </h2>
        <p className="mx-auto mt-5 max-w-md text-muted">
          Rate five films and CineMatch starts learning your taste.
        </p>
        <div className="mt-10 flex justify-center gap-3">
          <LinkButton href="/signup" size="lg" className="rounded-full px-7">
            Create your free account
          </LinkButton>
        </div>
      </Container>
    </section>
  );
}
