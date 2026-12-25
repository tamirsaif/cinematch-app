# CineMatch project brief

# PART 1: Working instructions and decisions

## 0. Implementation

Review the existing code and the product specification in Part 2 before making changes.
Follow the phases in section 10 without pausing between phases. Record architecture,
schema and implementation decisions in `docs/ARCHITECTURE.md`. After each phase,
check the app, tests and deployed preview. Document setup, verification and open issues.

## 1. Collaboration

- Ask before changing visual identity, key user flows, privacy behaviour or compatibility presentation.
  Batch related questions with two to four options and a recommendation.
- Keep code readable and explain non-obvious reasoning in algorithms and access policies.
- Prefer simple dependencies and document non-obvious choices.
- Commit in small steps with clear messages. Never commit secrets.
- Keep `.env.example` current and identify required accounts and keys early.

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Frontend + backend | Next.js (App Router) with TypeScript. Server-side logic lives in server actions and route handlers, not in client code. |
| Database | PostgreSQL hosted on **Supabase** |
| ORM and migrations | Prisma |
| Auth | **Supabase Auth**, with email/password and optional Google sign-in. Email verification and password reset must work. |
| File storage | Supabase Storage (profile pictures) |
| Styling | Tailwind CSS plus a custom design system (see section 7) |
| Movie data | TMDB API (see section 8) |
| Algorithms | Written in plain TypeScript as **pure functions** (no database or network calls inside the scoring logic), unit-tested with Vitest |
| Evaluation | Python notebooks later, for offline evaluation of the recommender (resume angle: ML/AI) |
| Hosting | **Deploy publicly from the start**: Vercel for the app, Supabase for data. Set up a deployed preview early. |
| Avatars | Default: generated from the user's initials (no upload needed). Optional: upload a real picture (validate type and size, e.g. JPEG/PNG/WebP, max about 2 MB). |
| Portfolio angle | Balanced software engineering and ML/AI. Quality of architecture, privacy enforcement, tests, and documented, evaluated algorithms matter as much as the UI. |

### How Supabase is used (important)

Supabase is used for **Postgres, Auth and Storage**. It is NOT used as a way for the browser to query tables directly.

- All data access goes through our own server code (Prisma, using the database connection string).
- All authorization and privacy decisions are made in ONE server-side module (section 4). Keep the policy independently testable.
- As defense in depth: enable Row Level Security (RLS) on every table with no permissive policies for the `anon` and `authenticated` roles. Then even a leaked public key cannot read data directly. Document it in `docs/ARCHITECTURE.md`.
- Use the pooled connection string for the running app and the direct connection string for migrations. Document why.
- Supabase free projects pause after a period of inactivity. Note how to handle this for a portfolio demo.

## 3. Proposed architecture (review and improve)

```
cinematch/
  docs/            PROJECT.md, ARCHITECTURE.md, ALGORITHMS.md, decisions log
  prisma/          schema.prisma, migrations, seed script
  src/
    app/           routes (pages, layouts, route handlers)
    components/    reusable UI (MovieCard, Poster, RatingStars, Avatar, ...)
    server/
      auth/        session helpers (getCurrentUser, requireUser)
      access/      privacy and authorization policy (single source of truth)
      services/    business logic (movies, ratings, follows, profiles)
      tmdb/        TMDB client, response mapping, caching
    algorithms/    PURE functions: taste profile, recommendations, compatibility
    lib/           validation schemas (zod), utilities, constants
  tests/           unit tests (algorithms, access policy), integration tests
  notebooks/       (later) Python evaluation of the recommender
```

Rules:
- Components never talk to the database. Pages call services. Services call the access policy and Prisma.
- Every input from the client is validated with zod on the server.
- `algorithms/` imports nothing from `server/` or the database. It takes plain data in and returns plain data out. This is what makes it testable and explainable.

## 4. Privacy and authorization (core requirement)

- Single module `server/access/` exposes functions such as `canViewProfile(viewer, target)`, `canViewActivity(...)`, `canViewWatchlist(...)`.
- Rules: public accounts are visible to everyone. Private accounts are fully visible only to the owner and to followers whose follow status is `accepted`. Everyone else sees only username, avatar and follower counts (decide the minimal safe set, and explain it).
- Every service that returns another user's data must call this policy. Do not rely on hiding things in the UI.
- Private accounts must not leak through: search results, review lists on movie pages, follower lists, recommendations, compatibility pages, or API responses. Think about each of these.
- Compatibility scores for a private profile you cannot view must not be computed or revealed.
- Write tests for the access policy covering: anonymous viewer, signed-in stranger, pending requester, accepted follower, owner, blocked or declined requester.
- Switching an account from private to public: decide what happens to pending follow requests, and document it.

## 5. Draft database schema (starting point; review it)

Use `uuid` primary keys for users (matching the Supabase auth user id) and TMDB ids as keys for movies and people.

- **profiles**: id (= auth user id), username (unique, case-insensitive), display_name, bio, avatar_url (nullable; null means initials avatar), is_private (default false), watchlist_visibility, created_at
- **movies** (cache of TMDB metadata): tmdb_id (PK), title, release_date, runtime, overview, poster_path, backdrop_path, tmdb_vote_average, tmdb_vote_count, cached_at
- **genres**: id, name. **movie_genres**: movie_id, genre_id
- **people**: tmdb_id (PK), name, profile_path
- **movie_credits**: movie_id, person_id, role (`director` or `cast`), cast_order, character
- **watch_entries**: user_id, movie_id, rating (nullable; store as integer 1 to 10 for half-star steps), watched_at, unique(user_id, movie_id). A rating implies the movie is watched.
- **reviews**: id, user_id, movie_id, body, created_at, updated_at, unique(user_id, movie_id). A review links to the user's watch entry. Rating without a review must be possible.
- **watchlist_items**: user_id, movie_id, added_at, unique(user_id, movie_id). Adding to watched should remove it from the watchlist.
- **favorite_movies**: user_id, movie_id, position
- **favorite_people**: user_id, person_id, kind (`director` or `actor`), position
- **follows**: follower_id, following_id, status (`pending` or `accepted`), created_at, primary key (follower_id, following_id), check follower_id != following_id
- Optional later: **taste_snapshots** (user_id, data as json, computed_at) to cache expensive computations.

Add indexes for common queries (reviews by movie, entries by user, follows in both directions, username search). Briefly note the reason for each index.

Open questions for you to resolve and record in `docs/ARCHITECTURE.md`: do we store full cast or the top N only? How do we refresh stale TMDB cache entries? How do we paginate feeds and lists?

## 6. Algorithms

Implement them yourself in TypeScript (no external AI API). Keep them readable, well commented and easy to improve, with the scoring formulas documented in `docs/ALGORITHMS.md`. Every algorithm returns **reasons**, not only numbers.

**Taste profile**: from a user's rated movies, build weighted preference vectors over genres, directors, actors and decades. Weight by rating relative to the user's own average, so a 4 from a harsh rater counts as a positive signal. Output top preferences and human-readable labels.

**Recommendations (v1, content-based)**: score unseen candidate movies by similarity to the user's taste vector (genre, director, cast overlap, plus a small popularity prior). Exclude watched movies. Return the top reasons per movie, such as "because you rated X and Y highly". Candidates come from TMDB discover and similar endpoints plus our own cache. Later ideas: collaborative filtering from other CineMatch users, diversity re-ranking.

**Compatibility**: combine several components, each with its own sub-score and explanation:
1. rating agreement on shared watched movies,
2. genre preference similarity (for example cosine similarity of taste vectors),
3. overlap of favorite directors and actors,
4. overall preference similarity.

**Confidence**: scale or shrink the score by the amount of data (number of shared movies and total ratings). With very little data, show a "not enough data yet" state or a low-confidence range, not a confident 92%. Explain the chosen formula.

**Output must include**: the score, a confidence level, the biggest similarities, the biggest differences, and shared movies they rated most differently.

Tests: hand-built tiny datasets with known expected outcomes, plus edge cases (no shared movies, one rating, identical users, opposite users).

## 7. Design direction

Premium cinematic dark UI with a distinctive identity, not a Letterboxd clone and not a generic dashboard. Elegant typography (a refined serif or display face for titles, a clean sans for UI). Posters and backdrops carry the visual weight. Strong hierarchy, generous spacing, subtle purposeful animation. Avoid heavy gradients, glassmorphism and generic AI-dashboard looks. Build a small design system first (colors, type scale, spacing, MovieCard, Avatar, buttons) and reuse it everywhere. Taste profile visualizations should be meaningful and cinematic. Responsive on mobile. Respect `prefers-reduced-motion` and keep contrast accessible.

## 8. TMDB requirements

- Use the TMDB v3 API with the **Read Access Token** (Bearer). Keep it server-side only. Never expose it to the browser.
- Show TMDB attribution: the TMDB logo and the notice "This product uses the TMDB API but is not endorsed or certified by TMDB." in the footer or about page.
- Check TMDB's current terms of use for caching and usage limits before designing the cache. Use TMDB's image CDN URLs for images and do not store image files ourselves. Respect rate limits.
- This is a non-commercial portfolio project.

## 9. Environment variables (finalize in `.env.example`)

See [Setup](SETUP.md) for configuration instructions.

- `DATABASE_URL` (app, transaction pooler on port 6543)
- `DIRECT_URL` (migrations and seed, session pooler on port 5432)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only, never exposed to the client)
- `TMDB_READ_ACCESS_TOKEN`
- `NEXT_PUBLIC_SITE_URL`
- `CRON_SECRET` (optional, enables cache pruning)
- `NEXT_PUBLIC_GOOGLE_SIGN_IN` (optional, defaults to false)

Configure optional Google OAuth credentials in the Supabase dashboard.

Never commit `.env*` files (except `.env.example`). Make sure only `NEXT_PUBLIC_` variables reach the browser.

## 10. Phases (build all of them, in order)

0. **Foundation**: repo, Next.js + TypeScript + Tailwind, lint/format, Vitest, `.env.example`, design tokens, first deploy to Vercel
1. **Database and auth**: Prisma schema + migrations, Supabase Auth (email and optional Google), profile creation, session helpers, RLS deny-all
2. **TMDB integration**: client, caching, search, movie detail page, genres/trending
3. **Core movie actions**: watched, ratings, reviews (create/edit/delete), watchlist
4. **Profiles v1**: username/bio/avatar (initials default + upload), favorites, activity lists
5. **Social and privacy**: follow/unfollow, requests, public/private enforcement, user search, access-policy tests
6. **Taste profile**: algorithm, tests, profile visualizations
7. **Recommendations**: algorithm, explanations, "why recommended" UI
8. **Compatibility**: algorithm with confidence handling, explanation UI
9. **Polish and hardening**: performance, query review, error handling, accessibility, empty states, rate limiting, security review
10. **Evaluation and write-up**: offline evaluation notebook, README, architecture doc, demo data, screenshots

Phases 6 to 8 depend on phase 3 (they need rating data), and phase 5 comes before 8 because compatibility must respect privacy. Seed realistic demo users so the algorithms can be developed and demonstrated before real users exist.

## 11. Definition of done (every phase)

- Feature works locally and on the deployed preview
- Input validation and error states handled
- Relevant tests written and passing
- No secrets committed; `.env.example` updated
- Existing functionality still works
- Short note of what changed recorded in the commit messages or `docs/ARCHITECTURE.md`
- Anything non-obvious recorded in `docs/ARCHITECTURE.md`

---

# PART 2: Product specification

## PRODUCT VISION

CineMatch is a social movie discovery platform that helps people discover movies based on their personal taste and connect with other people who share similar movie preferences.

Think of Letterboxd's movie tracking and social experience, but with a major emphasis on personalized movie recommendations and user taste compatibility.

The application should feel like a polished, premium cinematic product. It should have a distinctive identity rather than looking like a generic movie database or a direct Letterboxd clone.

## CORE FEATURES

### 1. Movie Search and Discovery
- Users can search for movies by title.
- Display relevant search results with movie posters, titles, and release years.
- Provide filters for genres, release years, and other useful categories.
- Create a visually appealing movie discovery page.
- Allow users to explore popular and trending movies.

### 2. Individual Movie Pages
Every movie should have its own dedicated page containing:
- Movie poster and backdrop.
- Title and release year.
- Synopsis.
- Genres and runtime.
- Director and cast.
- Average user rating.
- User reviews.
- Similar movie recommendations.

Users should be able to interact with movies directly from these pages.

### 3. Movie Ratings and Reviews
- Users can rate movies they have watched.
- Users can write, edit, and delete their reviews.
- Display reviews on individual movie pages.
- Display a user's reviews on their profile.
- Users should be able to rate movies without necessarily writing a review.

### 4. Watchlist and Watched History
Users should have two main movie collections:
- Watchlist: movies they want to watch.
- Watched: movies they have already watched.

Users should be able to easily add and remove movies from either collection. Their watched history should connect to their ratings and reviews.

### 5. User Profiles and Cinematic Taste
Every user should have a personalized profile with a visually distinctive cinematic design.

Profiles should include:
- Username and profile picture.
- Short biography.
- Favorite movies.
- Movie ratings and reviews.
- Watched history.
- Watchlist, subject to privacy settings.
- Favorite genres.
- Favorite directors and actors.
- Movie statistics and viewing patterns.
- A personalized cinematic taste profile.

The taste profile is particularly important. It should analyze the movies users watch and rate to identify their preferences. For example, it could identify whether someone gravitates toward psychological thrillers, complex narratives, science fiction, character-driven stories, and so on.

The profiles should look beautiful and cinematic, with meaningful visualizations rather than generic statistics.

### 6. Personalized Movie Recommendations
Build a recommendation system that suggests movies based on a user's existing viewing history and ratings.

The system should:
- Analyze previously watched and highly rated movies.
- Identify patterns in genre and movie preferences.
- Recommend movies that align with the user's taste.
- Avoid recommending movies the user has already watched.
- Explain why a particular movie was recommended.

Start with a sensible recommendation algorithm that we can understand, evaluate, and improve over time. Do not simply rely on an external AI API to generate recommendations.

### 7. Taste Compatibility
This is one of CineMatch's most important differentiating features.

Users should be able to search for another CineMatch user and visit their profile, subject to that user's privacy settings.

When viewing another user's profile, display a movie taste compatibility score.

The compatibility system should consider:
- Movies both users have watched.
- How similarly they rated shared movies.
- Their genre preferences.
- Their favorite directors and actors.
- Similarities in their overall movie preferences.

For example, two users might have a 92% taste compatibility score.

The system should also explain why two users are compatible and highlight their biggest similarities and differences.

Avoid producing misleading compatibility scores when users have very little movie history. The system should account for the amount of available data.

### 8. Following and Social Features
- Users can follow other users.
- Display follower and following counts.
- Users can search for other users.
- Users can view the profiles of people they follow, subject to privacy settings.
- Provide an option to unfollow users.

### 9. Account Privacy
Users should be able to choose between public and private accounts.

Public accounts:
- Other users can view their profiles and publicly visible movie activity.
- Other users can follow them without approval.

Private accounts:
- Other users cannot view their full profiles, movie activity, reviews, or watchlists unless approved.
- Other users can send follow requests.
- The account owner can accept or decline follow requests.
- Only approved followers can access private profile content.

Privacy must be enforced on the backend, not just by hiding elements in the frontend.

## DESIGN DIRECTION

Give CineMatch a premium cinematic aesthetic.

Some design preferences:
- Dark interface.
- Elegant typography.
- Cinematic movie posters and backdrops.
- Beautifully designed movie cards.
- Smooth transitions and subtle animations.
- Strong visual hierarchy.
- Thoughtful spacing and layouts.
- Consistent design language across the entire application.

Use a distinctive visual identity throughout the application.

Avoid excessive gradients, unnecessary glassmorphism, and generic AI-generated dashboard aesthetics. Prioritize a distinctive and cohesive visual identity.

## TECHNICAL EXPECTATIONS

Keep the full-stack architecture maintainable.

Prioritize:
- Clean and reusable components.
- Well-structured code.
- A properly designed relational database.
- Secure authentication.
- Proper authorization and privacy controls.
- Efficient database queries.
- Input validation and error handling.
- Responsive design.
- Maintainable backend logic.

For movie metadata, investigate using The Movie Database (TMDB) API. Keep API keys and other secrets in environment variables. Respect the provider's attribution and usage requirements.

Implement recommendation and compatibility scoring directly in TypeScript.

## OVERALL GOAL

Build CineMatch into a polished, fully functional movie discovery and social platform.

The most important differentiators are its personalized movie recommendations, detailed cinematic user profiles, and movie taste compatibility system.
