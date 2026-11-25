/**
 * Official TMDB "alt short" logo, loaded from TMDB's own asset server (we don't
 * re-host it). TMDB's terms require the logo to be less prominent than our own
 * branding, so it only appears small, in the footer and on the About page.
 */
const TMDB_LOGO =
  "https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg";

export function TmdbLogo({ className }: { className?: string }) {
  // A plain <img> is deliberate: an SVG logo gains nothing from next/image optimisation.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={TMDB_LOGO} alt="TMDB" className={className} width={92} height={12} />;
}

/** Wording from TMDB's API Terms of Use, section 3. */
export const TMDB_NOTICE =
  "This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.";
