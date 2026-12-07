# CineMatch roadmap

Remaining work in priority order, as of 2026-12-06. Status details and known issues are
in `HANDOFF.md`; rules in `AGENTS.md`. Items marked **[owner]** need the owner to act in
an external dashboard or approve something; agents can prepare everything else.

## Recommended immediate next steps

1. **Verify the signed-in experience on the live site** (task 1). It's the biggest gap
   between "tested" and "verified".
2. **Add CI** (task 2). Cheap, protects `main`, which deploys straight to production.
3. Then, before the site is shared publicly: **custom SMTP** (task 3) and
   **Google sign-in** (task 4).

## Tasks

### 1. Live verification of signed-in flows

Priority: highest. Depends on: a signed-in test account **[owner]** (the owner's own
account, or one they create; agents must not create accounts or handle passwords).

Check on https://cinematch-ivory-six.vercel.app, desktop and 375 px mobile:

- `/home`: "Tonight's pick" layout, reasons, grid, activity feed empty state.
- Review create → edit → delete on a film page; watchlist add/remove; un-watch deletes the review.
- Settings: profile fields, privacy toggle, watchlist visibility; **avatar upload**
  (first upload creates the `avatars` Storage bucket), remove avatar; favourites pickers.
- Follow a public demo user; request a private one (`cerebral_cass`, `midnight_matinee`)
  and confirm the minimal card stays until accepted; compatibility page.
- Password reset end to end.

Acceptance: every flow above works with no console errors; any bug found is fixed with a
regression test where possible; results recorded in `HANDOFF.md` §2.

### 2. Continuous integration

Priority: high. Depends on: nothing.

Add a GitHub Actions workflow on push and pull request: `npm ci`, `npm run lint`,
`npm run typecheck`, `npm test`, `npm run build` (no secrets needed: tests use PGlite,
and the build tolerates missing env vars). Node ≥ 22.

Acceptance: workflow green on `main`; a failing test turns it red; README shows a
status badge.

### 3. Production email (custom SMTP)

Priority: high before sharing the link. Depends on: an email provider account (e.g.
Resend) **[owner]**; ideally a domain.

Configure Supabase → Authentication → SMTP Settings. Also apply the `token_hash` email
templates from `docs/SETUP.md` §2.5 so links work on any device (status unknown).

Acceptance: sign-up confirmation and password-reset emails arrive from the custom sender;
links opened on a different device than the sign-up still work; several sign-ups in a few
minutes all receive mail.

### 4. Google sign-in

Priority: high (required by the brief). Depends on: Google Cloud OAuth client and
Supabase provider setup **[owner]** (`docs/SETUP.md` §3).

Set `NEXT_PUBLIC_GOOGLE_SIGN_IN="true"` in Vercel and `.env.local`, redeploy.

Acceptance: "Continue with Google" appears on `/login` and `/signup`; a new Google user
lands on `/onboarding`, a returning one on `/home`; `next` redirects are preserved.

### 5. Better "More like it" on film pages

Priority: medium. Depends on: nothing.

When TMDB `/recommendations` is thin, rank candidates with our own content scorer
(features of the current film as a one-film "taste") instead of falling back to
TMDB `/similar`, or blend both. Keep it explainable and fast (cached films first).

Acceptance: Inception's list contains closely related films (Nolan / heist / mind-bending
sci-fi), not _Paycheck_/_Push_; unit tests for the new ranking; page time not worse.

### 6. Portfolio finish (Phase 10 remainder)

Priority: medium. Depends on: task 1 (screenshots should show verified screens); for the
evaluation, the owner's OK to download MovieLens "latest-small" **[owner]**.

- README screenshots (landing, film page, profile taste portrait, compatibility, search
  palette; desktop + one mobile), stored in `docs/screenshots/`.
- Run `notebooks/evaluate_recommender.py --data <ml-latest-small>`; record precision@10,
  recall@10, NDCG@10 and coverage vs popularity/random in `notebooks/README.md` and
  `docs/ALGORITHMS.md`. Optionally tune weights and document what changed.

Acceptance: README shows screenshots; real MovieLens numbers are documented with the date
and settings; any formula change is mirrored in TypeScript and Python with tests.

### 7. Recommendation performance and robustness

Priority: medium. Depends on: nothing (measure on live after task 1).

Measure first-run latency of `/home` recommendations on Vercel. If slow, compute the
snapshot after the rating action (`after()`), or cap new TMDB fetches lower and fill in
on later visits. Consider a shared rate-limit store (e.g. Upstash) only if abuse appears.

Acceptance: `/home` shows something within ~2 s for a user with a fresh snapshot need
(skeleton then results is fine); no function timeouts in Vercel logs.

### 8. Operational checks

Priority: medium-low. Depends on: Vercel dashboard access **[owner]**.

Confirm `CRON_SECRET` is set in Vercel and that the daily `/api/health` cron runs (Vercel
→ Settings → Cron Jobs / logs). Confirm the Supabase project stays active.

Acceptance: cron runs logged daily; `/api/health` returns `{"ok":true,"pruned":N}` when
called with the secret.

### 9. Account management

Priority: low (not in the brief, expected by real users). Depends on: tasks 1–3.

- Delete account (deletes the profile → cascades; delete the Supabase auth user with the
  service-role client; delete avatar files).
- Change username (with reserved-name and uniqueness checks) and email (Supabase flow).

Acceptance: deletion removes all user rows, their storage files and the auth user;
integration tests cover the cascade; UI requires explicit confirmation.

### 10. Social extensions

Priority: low. Depends on: task 1.

Blocking users (must integrate with `src/server/access/policy.ts` and its tests),
in-app notifications for follow requests/accepts, likes on reviews.

Acceptance: access-policy tests extended for blocked viewers in every surface listed in
`docs/ARCHITECTURE.md` §5 (search, reviews, follow lists, feed, compatibility).

### 11. Recommender v2

Priority: low / portfolio stretch. Depends on: task 6 (evaluation baseline) and enough
real users.

Item-item collaborative filtering from CineMatch ratings blended with the content score;
genre-level diversity re-ranking (MMR). Evaluate offline before shipping.

Acceptance: beats v1 on NDCG@10 in the offline evaluation without lowering coverage; the
reasons shown to users still explain each recommendation.

## Dependency overview

```
1 live verification ──► 6 screenshots, 7 perf measurement, 9, 10
2 CI                    (independent)
3 SMTP [owner] ──► 9 account management
4 Google [owner]        (independent)
5 More like it          (independent)
6 MovieLens [owner OK] ──► 11 recommender v2
8 ops checks [owner]    (independent)
```
