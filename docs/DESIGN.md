# CineMatch design direction (v2, 2026-11-25)

The goal: a site that feels as considered as the films it shows. Quiet, confident, and
quick. The posters are the colour; everything else steps back.

## What changed and why

Review of v1 (desktop 800px and mobile 375px) found:

| Problem                                                                                       | Fix                                                                                                                                     |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Landing page was a headline and a button: nothing showed what the product does                | Poster-wall hero plus three real product previews (taste portrait, explained recommendation, taste match), computed from the demo users |
| Search required pressing Enter and loaded a grid of grey boxes                                | Instant search palette (⌘K or `/`) with live results under the field; the search page also updates as you type                          |
| Mobile header overflowed: "Sign in" wrapped and "Join" fell off screen                        | Compact mobile header: wordmark, search icon, account                                                                                   |
| Images popped in, or sat as grey boxes while loading                                          | Images fade in on load over a soft shimmer                                                                                              |
| Film page: cast names truncated at mid widths; rating controls far below the fold on phones   | Cast becomes a scrolling row of portraits with full names; on phones the action panel comes straight after the title                    |
| Film grain ended in a hard line at the bottom of heroes                                       | Grain now fades out with a mask; heroes melt into the page                                                                              |
| Every poster went through Vercel's image optimiser (slow first view, capped on the free plan) | Custom loader fetches the right size straight from TMDB's CDN                                                                           |

## Principles

1. **Content is the colour.** The UI stays in warm neutrals; amber is used for one thing
   per view (the primary action or the key number).
2. **One typeface for voice, one for work.** Fraunces for titles and numbers, Inter for
   everything you read or click. Kept from v1: it already looked right.
3. **Motion explains, never decorates.** Fades of 200–600ms on a single easing curve;
   the only continuous motion is the slow poster wall, and it stops for
   `prefers-reduced-motion`.
4. **Fast feels beautiful.** Results appear while you type, images fade in instead of
   popping, and nothing shifts layout as it loads.
5. **Everything works by keyboard,** with visible focus.

## Search palette spec

- Opens from the header search button, ⌘K / Ctrl+K, or `/`.
- Results start after 2 characters, debounced 180ms, cached per query, and in-flight
  requests are cancelled when you keep typing.
- Groups: Films (poster, title, year, TMDB rating) and People (CineMatch users, minimal
  card fields only, so private accounts don't leak).
- ↑/↓ move, Enter opens, Esc closes; "See all results" goes to the full search page.
- With an empty field: your recent searches (stored in this browser only) and quick links.
- `GET /api/search` is rate limited per IP.
