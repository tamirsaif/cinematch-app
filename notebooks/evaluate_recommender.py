# %% [markdown]
# # Offline evaluation of the CineMatch recommender
#
# This notebook-style script (cells are marked with `# %%`, so it opens as a notebook in
# VS Code or Jupyter with Jupytext) re-implements the **same formulas** as
# `src/algorithms/taste.ts` and `src/algorithms/recommend.ts`, then measures how well
# they predict films people go on to like.
#
# **Data.** MovieLens "latest-small" (100k ratings, 600 users, 9k films) from GroupLens,
# https://grouplens.org/datasets/movielens/ . We deliberately do NOT use TMDB data: TMDB's
# terms forbid using its content to validate ML systems. MovieLens gives us genres and
# user tags (as a stand-in for TMDB keywords), but no directors or cast, so this
# evaluates the genre + keyword + decade part of the model.
#
# **Protocol (leave-some-out).** For every user with ≥ 20 ratings: hide a random 20% of
# their ratings. Build the taste profile from the remaining 80%. Rank every film the user
# hasn't rated in the training part. A hidden film the user rated ≥ 4.0 / 5 counts as a
# "relevant" item. Metrics: precision@10, recall@10, NDCG@10, and catalogue coverage.
#
# **Baselines.** Most-popular (by number of ratings) and random. A recommender that
# can't beat "most popular" isn't personalising.
#
# Run: `python3 notebooks/evaluate_recommender.py --data path/to/ml-latest-small`
# or, to check the code without downloading anything: `--synthetic`.
# Standard library only.

# %%
from __future__ import annotations

import argparse
import csv
import math
import random
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

SPREAD = 2.5  # rating points (1..10 scale) that make a signal of ±1
UNRATED_SIGNAL = 0.15
SHRINKAGE_K = 2.0
DIM_WEIGHT = {"genre": 0.30, "keyword": 0.25, "decade": 0.10}
PRIOR_WEIGHT = 0.15
PRIOR_C, PRIOR_M = 6.5, 200


@dataclass
class Film:
    id: int
    title: str
    year: int | None
    genres: list[str]
    keywords: list[str] = field(default_factory=list)
    vote_avg: float = 6.5  # on the 1..10 scale, filled from training ratings
    vote_count: int = 0


# %% [markdown]
# ## Features and taste profile (mirrors `features.ts` and `taste.ts`)

# %%
def features(f: Film) -> list[tuple[str, str, float]]:
    out = [("g:" + g, "genre", 1.0) for g in f.genres]
    if f.keywords:
        w = 1 / math.sqrt(len(f.keywords))
        out += [("k:" + k, "keyword", w) for k in f.keywords]
    if f.year:
        out.append((f"y:{f.year // 10 * 10}", "decade", 1.0))
    return out


def signal(rating: float | None, mean: float) -> float:
    if rating is None:
        return UNRATED_SIGNAL
    return max(-2.0, min(2.0, (rating - mean) / SPREAD))


def taste_profile(diary: list[tuple[Film, float]]) -> dict[str, float]:
    mean = sum(r for _, r in diary) / len(diary)
    num: dict[str, float] = defaultdict(float)
    sup: dict[str, float] = defaultdict(float)
    for film, r in diary:
        s = signal(r, mean)
        for key, _, w in features(film):
            num[key] += s * w
            sup[key] += w
    return {k: num[k] / (sup[k] + SHRINKAGE_K) for k in num}


# %% [markdown]
# ## Scoring (mirrors `recommend.ts`)

# %%
def quality_prior(f: Film) -> float:
    q = (f.vote_count * f.vote_avg + PRIOR_M * PRIOR_C) / (f.vote_count + PRIOR_M)
    return (q - PRIOR_C) / 10


def score(profile: dict[str, float], f: Film) -> float:
    by_dim: dict[str, list[float]] = defaultdict(lambda: [0.0, 0.0])
    for key, dim, w in features(f):
        acc = by_dim[dim]
        acc[0] += profile.get(key, 0.0) * w
        acc[1] += w
    content = sum(DIM_WEIGHT[d] * (n / math.sqrt(w)) for d, (n, w) in by_dim.items() if w > 0)
    return content + PRIOR_WEIGHT * quality_prior(f)


# %% [markdown]
# ## Data loading

# %%
def load_movielens(path: Path):
    films: dict[int, Film] = {}
    with open(path / "movies.csv", newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            title = row["title"].strip()
            year = int(title[-5:-1]) if title.endswith(")") and title[-5:-1].isdigit() else None
            genres = [g for g in row["genres"].split("|") if g != "(no genres listed)"]
            films[int(row["movieId"])] = Film(int(row["movieId"]), title, year, genres)
    tags_path = path / "tags.csv"
    if tags_path.exists():
        counts: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
        with open(tags_path, newline="", encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                counts[int(row["movieId"])][row["tag"].strip().lower()] += 1
        for mid, c in counts.items():
            if mid in films:
                films[mid].keywords = [t for t, _ in sorted(c.items(), key=lambda x: -x[1])[:20]]
    ratings: dict[int, dict[int, float]] = defaultdict(dict)
    with open(path / "ratings.csv", newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            # MovieLens uses 0.5..5 stars; CineMatch stores 1..10.
            ratings[int(row["userId"])][int(row["movieId"])] = float(row["rating"]) * 2
    return films, ratings


def synthetic(seed: int = 7):
    """Users with hidden genre preferences, so the expected result is known: a working
    recommender should clearly beat popularity here."""
    rng = random.Random(seed)
    genres = ["Drama", "Comedy", "Horror", "Sci-Fi", "Romance", "Crime", "Animation", "War"]
    films = {}
    for i in range(1, 801):
        gs = rng.sample(genres, rng.choice([1, 2, 2, 3]))
        films[i] = Film(i, f"Film {i}", rng.randint(1950, 2023), gs, [f"theme{rng.randint(1, 60)}" for _ in range(3)])
    ratings: dict[int, dict[int, float]] = defaultdict(dict)
    for u in range(1, 301):
        pref = {g: rng.uniform(-1, 1) for g in genres}
        centre = rng.uniform(5, 8)
        for f in rng.sample(list(films.values()), rng.randint(30, 120)):
            raw = centre + 2.5 * sum(pref[g] for g in f.genres) / math.sqrt(len(f.genres)) + rng.gauss(0, 1.2)
            ratings[u][f.id] = float(max(1, min(10, round(raw))))
    return films, ratings


# %% [markdown]
# ## Evaluation

# %%
def ndcg(ranked: list[int], relevant: set[int], k: int) -> float:
    dcg = sum(1 / math.log2(i + 2) for i, m in enumerate(ranked[:k]) if m in relevant)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(k, len(relevant))))
    return dcg / ideal if ideal else 0.0


def evaluate(films, ratings, k: int = 10, holdout: float = 0.2, seed: int = 42, max_users: int | None = None):
    rng = random.Random(seed)
    users = [u for u, r in ratings.items() if len(r) >= 20]
    if max_users:
        users = users[:max_users]

    # Split once so every method sees the same train/test data.
    splits = {}
    for u in users:
        items = list(ratings[u].items())
        rng.shuffle(items)
        n_test = max(1, int(len(items) * holdout))
        splits[u] = (dict(items[n_test:]), dict(items[:n_test]))

    # Popularity and vote stats from TRAINING data only (no leakage).
    pop: dict[int, int] = defaultdict(int)
    sums: dict[int, float] = defaultdict(float)
    for u in users:
        for m, r in splits[u][0].items():
            pop[m] += 1
            sums[m] += r
    for m, f in films.items():
        f.vote_count = pop.get(m, 0)
        f.vote_avg = sums[m] / pop[m] if pop.get(m) else PRIOR_C
    by_pop = sorted(films, key=lambda m: -pop.get(m, 0))

    results = {name: defaultdict(float) for name in ("cinematch", "popularity", "random")}
    recommended: dict[str, set[int]] = {name: set() for name in results}
    evaluated = 0
    for u in users:
        train, test = splits[u]
        relevant = {m for m, r in test.items() if r >= 8}  # ≥ 4 stars
        if not relevant:
            continue
        evaluated += 1
        profile = taste_profile([(films[m], r) for m, r in train.items() if m in films])
        candidates = [m for m in films if m not in train]
        ranked = {
            "cinematch": sorted(candidates, key=lambda m: -score(profile, films[m]))[:k],
            "popularity": [m for m in by_pop if m not in train][:k],
            "random": rng.sample(candidates, k),
        }
        for name, top in ranked.items():
            hits = sum(1 for m in top if m in relevant)
            results[name]["precision"] += hits / k
            results[name]["recall"] += hits / len(relevant)
            results[name]["ndcg"] += ndcg(top, relevant, k)
            recommended[name].update(top)

    print(f"\nEvaluated {evaluated} users, {len(films)} films, k={k}\n")
    print(f"| method | precision@{k} | recall@{k} | NDCG@{k} | coverage |")
    print("|---|---|---|---|---|")
    for name, m in results.items():
        cov = len(recommended[name]) / len(films)
        print(f"| {name} | {m['precision'] / evaluated:.3f} | {m['recall'] / evaluated:.3f} | {m['ndcg'] / evaluated:.3f} | {cov:.1%} |")
    return {name: {k2: v / evaluated for k2, v in m.items()} for name, m in results.items()}


# %%
if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, help="folder with MovieLens movies.csv, ratings.csv, tags.csv")
    ap.add_argument("--synthetic", action="store_true", help="use generated data (no download)")
    ap.add_argument("--max-users", type=int, default=None)
    args = ap.parse_args()
    if args.synthetic or not args.data:
        print("Using synthetic data (pass --data to evaluate on MovieLens).")
        evaluate(*synthetic(), max_users=args.max_users)
    else:
        evaluate(*load_movielens(args.data), max_users=args.max_users)

# %% [markdown]
# ## Reading the results
#
# - On MovieLens, **popularity is a strong baseline**: popular films are popular because
#   many people like them. A content-based model built from genres and tags alone often
#   only matches it on precision while recommending a far wider catalogue (coverage).
#   Directors and cast, which CineMatch has in production but MovieLens doesn't, are
#   usually the strongest content signals.
# - Things to try, each a one-line change here and in `recommend.ts`: the dimension
#   weights, `SHRINKAGE_K`, the prior weight, or blending the content score with
#   popularity. Keep a change only if it improves NDCG without collapsing coverage.
