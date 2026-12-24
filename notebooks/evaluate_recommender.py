# %% [markdown]
# # Offline evaluation of the CineMatch recommender
# See README.md for the protocol, feature differences, and reproduction commands.

# %%
from __future__ import annotations

import argparse
import csv
import math
import random
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

SPREAD = 2.5
SHRINKAGE_K = 2.0
DIM_WEIGHT = {"genre": 0.30, "decade": 0.10}
PRIOR_WEIGHT = 0.15
PRIOR_C, PRIOR_M = 6.5, 200


@dataclass(frozen=True)
class Rating:
    user: int
    movie: int
    score: float  # CineMatch scale: 1..10
    timestamp: int


def features(genres: list[str], year: int | None) -> dict[str, float]:
    weights = {f"g:{genre}": DIM_WEIGHT["genre"] / math.sqrt(len(genres)) for genre in genres}
    if year:
        weights[f"y:{year // 10 * 10}"] = DIM_WEIGHT["decade"]
    return weights


def load_movielens(path: Path):
    films = {}
    with (path / "movies.csv").open(newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            year = re.search(r"\((\d{4})\)\s*$", row["title"])
            genres = [g for g in row["genres"].split("|") if g != "(no genres listed)"]
            films[int(row["movieId"])] = features(genres, int(year[1]) if year else None)
    with (path / "ratings.csv").open(newline="", encoding="utf-8") as fh:
        ratings = [
            Rating(int(r["userId"]), int(r["movieId"]), float(r["rating"]) * 2, int(r["timestamp"]))
            for r in csv.DictReader(fh)
        ]
    return films, ratings


def synthetic(seed: int = 7):
    """Generate users with hidden genre preferences for an offline smoke test."""
    rng = random.Random(seed)
    genres = ["Drama", "Comedy", "Horror", "Sci-Fi", "Romance", "Crime", "Animation", "War"]
    film_genres = {
        mid: rng.sample(genres, rng.choice([1, 2, 2, 3])) for mid in range(1, 801)
    }
    films = {mid: features(gs, rng.randint(1950, 2023)) for mid, gs in film_genres.items()}
    ratings = []
    for user in range(1, 301):
        pref = {g: rng.uniform(-1, 1) for g in genres}
        centre = rng.uniform(5, 8)
        for mid in rng.sample(list(films), rng.randint(30, 120)):
            gs = film_genres[mid]
            raw = centre + SPREAD * sum(pref[g] for g in gs) / math.sqrt(len(gs)) + rng.gauss(0, 1.2)
            ratings.append(Rating(user, mid, max(1, min(10, round(raw))), rng.randrange(1_000_000)))
    return films, ratings


# %%
def split_ratings(ratings: list[Rating]):
    """Use one global cutoff, with all ratings tied at the cutoff held out."""
    cutoff = sorted(r.timestamp for r in ratings)[int(len(ratings) * 0.8)]
    train = defaultdict(dict)
    test = defaultdict(dict)
    for rating in ratings:
        partition = train if rating.timestamp < cutoff else test
        partition[rating.user][rating.movie] = rating.score
    return cutoff, train, test


def training_priors(train):
    counts = Counter()
    sums = defaultdict(float)
    for diary in train.values():
        for mid, score in diary.items():
            counts[mid] += 1
            sums[mid] += score
    # Match the production scorer's four-decimal rounding of the weighted prior.
    prior = {
        mid: math.floor(
            1e4 * PRIOR_WEIGHT * ((sums[mid] + PRIOR_M * PRIOR_C) / (count + PRIOR_M) - PRIOR_C)
            / 10 + 0.5
        ) / 1e4
        for mid, count in counts.items()
    }
    return counts, prior


def taste_profile(films, diary):
    mean = sum(diary.values()) / len(diary)
    support = Counter()
    totals = defaultdict(float)
    for mid, rating in diary.items():
        signal = max(-2.0, min(2.0, (rating - mean) / SPREAD))
        for key in films[mid]:
            totals[key] += signal
            support[key] += 1
    return {key: totals[key] / (support[key] + SHRINKAGE_K) for key in totals}


def ranking_metrics(top, relevant, k):
    hits = [i for i, mid in enumerate(top) if mid in relevant]
    dcg = sum(1 / math.log2(i + 2) for i in hits)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(k, len(relevant))))
    return len(hits) / k, len(hits) / len(relevant), dcg / ideal


def evaluate(films, ratings, k: int = 10, seed: int = 42):
    cutoff, train, test = split_ratings(ratings)
    counts, prior = training_priors(train)
    catalogue = set(counts)
    by_pop = sorted(catalogue, key=lambda mid: (-counts[mid], mid))
    rng = random.Random(seed)
    results = {name: [0.0, 0.0, 0.0] for name in ("cinematch", "popularity", "random")}
    recommended = {name: set() for name in results}
    evaluated = 0
    eligible = 0

    for user, diary in sorted(train.items()):
        if len(diary) < 20:
            continue
        eligible += 1
        candidates = catalogue.difference(diary)
        relevant = {mid for mid, rating in test.get(user, {}).items() if rating >= 8} & candidates
        if not relevant:
            continue
        evaluated += 1
        profile = taste_profile(films, diary)

        def score(mid):
            return sum(profile.get(key, 0) * w for key, w in films[mid].items()) + prior[mid]

        ranked = {
            "cinematch": sorted(candidates, key=lambda mid: (-score(mid), mid))[:k],
            "popularity": [mid for mid in by_pop if mid in candidates][:k],
            "random": rng.sample(sorted(candidates), min(k, len(candidates))),
        }
        for name, top in ranked.items():
            for i, value in enumerate(ranking_metrics(top, relevant, k)):
                results[name][i] += value
            recommended[name].update(top)

    if not evaluated:
        raise ValueError("No users with 20 training ratings and a recommendable relevant test film")
    print(f"Cutoff: {cutoff} ({datetime.fromtimestamp(cutoff, timezone.utc).isoformat()})")
    n_train = sum(map(len, train.values()))
    n_test = sum(map(len, test.values()))
    print(f"Ratings: {n_train} train, {n_test} test")
    print(f"Users: {len({r.user for r in ratings})} total, {eligible} with 20+ training ratings, {evaluated} scored")
    print(f"Films: {len(films)} total, {len(catalogue)} in training catalogue")
    print(f"| Method | Precision@{k} | Recall@{k} | NDCG@{k} | Catalogue coverage |")
    print("|---|---:|---:|---:|---:|")
    for name, totals in results.items():
        scores = " | ".join(f"{value / evaluated:.5f}" for value in totals)
        print(f"| {name} | {scores} | {len(recommended[name]) / len(catalogue):.2%} |")


# %%
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--data", type=Path, help="directory with MovieLens movies.csv and ratings.csv")
    source.add_argument("--synthetic", action="store_true", help="use generated data")
    args = parser.parse_args()
    evaluate(*(synthetic() if args.synthetic else load_movielens(args.data)))
