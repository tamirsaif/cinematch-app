# CineMatch algorithms

All three algorithms live in `src/algorithms/` as pure TypeScript functions: plain data
in, plain data out, no database or network calls. That makes them easy to test
(`tests/unit/taste.test.ts`, `recommend.test.ts`, `compatibility.test.ts`) and easy to
change. Every constant below is exported, so you can tune it in one place.

Shared vocabulary:

- **Rating**: an integer 1..10 (half-star steps; 7 = 3.5 stars).
- **Feature**: something a film "has", with a string key and a weight
  (`src/algorithms/features.ts`):

  | Dimension       | Key                   | Weight per film                             |
  | --------------- | --------------------- | ------------------------------------------- |
  | genre           | `g:<tmdb genre id>`   | 1                                           |
  | keyword (theme) | `k:<tmdb keyword id>` | 1 / √(number of keywords on the film)       |
  | director        | `d:<tmdb person id>`  | 1                                           |
  | actor           | `a:<tmdb person id>`  | 1.0 for billing 0–2, 0.5 for 3–7, 0.2 after |
  | decade          | `y:1990`              | 1                                           |

  Keyword weights shrink with the count so a film tagged with 20 themes doesn't outweigh
  its genres. Lead actors say more about a film than the 12th-billed ones.

---

## 1. Taste profile (`taste.ts`)

**Goal:** how much a person likes each genre, theme, director, actor and decade, in a
way that's fair to harsh and generous raters alike.

**Step 1: signal per film, relative to the user's own mean.**

```
signal = clamp((rating − userMean) / 2.5, −2, +2)
```

A 7/10 from someone who averages 5 is a strong positive (+0.8). The same 7 from someone
who averages 9 is negative (−0.8). Watched-but-unrated films get `+0.15`: choosing to
watch something is weak evidence of interest.

**Step 2: affinity per feature, with shrinkage.**

```
affinity(f) = Σ signal_i · w_i(f)  /  (Σ w_i(f) + K)        K = 2
```

Without `K`, a director you've seen once and loved would sit at the top with a perfect
score. `K = 2` acts like two neutral films already counted, so a feature needs
several consistent ratings before its affinity becomes large. (This is the same idea as
a Bayesian average.)

**Step 3: summary.** `summarizeTaste` ranks features per dimension (features seen in
fewer than 2 films are hidden), finds the genre _pairs_ that recur in liked films
("Mystery + Thriller" → "puzzle-box thrillers"), and writes traits such as "Rates
Denis Villeneuve's films above their own average" or "A tough critic". Below 5 films it
says nothing rather than guess.

**Worked example** (from the tests): a harsh rater (mean 5.3) rates _Arrival_ and
_Blade Runner 2049_ 8, _Interstellar_ 7, _Tenet_ 6, two Apatow comedies 2, _Halloween_ 4. Drama comes out on top (every drama was rated 7+), Science Fiction second (dragged
down by the lukewarm _Tenet_), Comedy at the bottom, Villeneuve as the top director.

---

## 2. Recommendations v1 (`recommend.ts`)

**Content-based**: recommend unseen films whose features match the taste profile.

**Candidates** (`src/server/services/recommendations.ts`): TMDB "recommendations" for
the user's 6 best-liked films, TMDB discover for their top two genres (by rating and by
popularity), and films already in our cache by their top directors. Watched and
watchlisted films are excluded. At most 60 new films are fetched from TMDB per run.

**Score** for candidate `c`:

```
match_D   = Σ_{f ∈ c, f in D} taste(f) · w(f)  /  √(Σ w(f))       for each dimension D
content   = 0.30·genre + 0.25·keyword + 0.20·director + 0.15·actor + 0.10·decade
quality   = (v·R + 200·6.5) / (v + 200)          (TMDB Bayesian average; v votes, R mean)
prior     = (quality − 6.5) / 10
score     = content + 0.15 · prior
```

- `√(Σ w)` is a compromise between a sum (would favour films with long cast lists) and
  a mean (one great match among many unknown features would be diluted).
- The prior only breaks ties between similar matches; a 10/10 from 2 voters barely
  moves it.
- Films scoring ≤ 0 are never recommended (we expect you'd dislike them).

**Diversity:** walking the list best-first, at most 2 films per director.

**Reasons:** each result explains itself:

1. _"Because you rated X and Y highly"_: the liked diary films with the most weighted
   feature overlap (directors ×3, keywords ×2, actors ×1.5, genres ×1), requiring a
   real resemblance, not just one shared genre.
2. The strongest contributing director, actor, themes and genres.
3. "Widely acclaimed" when the prior was a big part of the score.

**Caching:** results are stored per user in `recommendation_snapshots` with a
fingerprint of their diary and watchlist; they're recomputed when either changes, or
after 24 hours.

**Ideas for v2:** collaborative filtering from CineMatch users' ratings (item-item
similarity), maximal-marginal-relevance re-ranking for diversity across genres, and
learning the dimension weights from the offline evaluation.

---

## 3. Compatibility (`compatibility.ts`)

Four components, each in [0, 1] and each with its own sentence of explanation:

| Component          | Weight | How                                                                              |
| ------------------ | ------ | -------------------------------------------------------------------------------- |
| Rating agreement   | 0.40   | Films both rated. Centre each rating on its rater's mean; per film `1 − min(1,   | Δa − Δb | / 5)`; average. |
| Genre preferences  | 0.20   | Cosine similarity of the genre-affinity vectors, mapped from [−1, 1] to [0, 1].  |
| Directors & actors | 0.15   | Explicit favourites ∪ top-5 liked directors and actors. Jaccard ×2, capped at 1. |
| Overall taste      | 0.25   | Cosine similarity of the full taste vectors (all dimensions), mapped to [0, 1].  |

A component with no data (e.g. no shared films) is dropped and the weights are
renormalised.

Centring matters: a harsh and a generous rater who _rank_ films the same way agree
fully (tested).

### Confidence

```
c_shared   = n_shared / (n_shared + 6)
c_profile  = n_min / (n_min + 20)
confidence = 0.6 · c_shared + 0.4 · c_profile             (always < 1)

shown = 0.5 + (raw − 0.5) · √confidence
range = shown ± 0.25 · (1 − confidence)
label = high (≥ 0.65) · medium (≥ 0.40) · low
```

- `n_shared` = films both rated, `n_min` = the smaller of the two rated-film counts.
- With little data the score is pulled toward a neutral 50% and the range widens, so
  two people with 3 shared films can't get a confident "92%".
- **Not enough data:** if either person has rated fewer than 5 films, or they share
  fewer than 2 rated films while one of them has fewer than 20, no number is shown at
  all: "Not enough shared films yet".

### Output

Score, range, confidence label, the components with explanations, the biggest
similarities ("You both love Denis Villeneuve's films"), the biggest differences
("You love horror; they're less keen"), the shared films rated most differently, and
the shared films both loved.

### Privacy

`getCompatibility` (`src/server/services/compatibility.ts`) checks the access policy
**before** loading the other person's diary. If you can't fully view a private profile,
nothing is computed (an integration test asserts the diary loader is never called).

---

## 4. Evaluation

See `notebooks/README.md`. The offline evaluation runs on the public MovieLens dataset
(TMDB's terms forbid using TMDB content to validate ML systems), re-implementing the
same formulas in Python and measuring precision@k / recall@k on held-out ratings
against a popularity baseline.
