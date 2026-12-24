# Recommender evaluation

The Python evaluator uses the standard library. Download and extract the September 2018
MovieLens latest-small release from [GroupLens](https://grouplens.org/datasets/movielens/latest/).
The script reads `movies.csv` and `ratings.csv`.

```bash
python3 notebooks/evaluate_recommender.py --data /path/to/ml-latest-small
python3 notebooks/evaluate_recommender.py --synthetic
python3 -B -m unittest discover -s notebooks
```

## Protocol

- Sort the rating timestamps globally and use the timestamp at the 80% index as the
  cutoff. Every rating at or after that timestamp goes into test, including ties.
- Build each taste profile from that user's training ratings. Compute popularity (rating
  count) and the quality prior using all training ratings, including users who are ineligible
  for scoring. Identify catalogue items from training ratings only. Exclude films the
  viewer rated in training from every ranker's candidates.
- Score users with at least 20 training ratings and at least one eligible held-out film
  rated 4 stars or higher. Compare against popularity and uniform random sampling without
  replacement (seed 42). Break score and popularity ties by ascending movie ID.
- Macro-average Precision@10, Recall@10 and binary NDCG@10 across the same users. Coverage is
  the share of the 7,867-film training catalogue that appears in at least one top-10 list.
  Unrated items count as unobserved relevance, and held-out films absent from the training
  catalogue are outside the evaluation.

**This measures a reduced-feature ranker.** The Python port uses genres, release decades,
mean-centred rating signals, shrinkage and a quality prior from training ratings. It
leaves out timestamped user tags to avoid incorporating later activity. MovieLens lacks
production TMDB keywords, directors and cast. The benchmark ranks the eligible catalogue
at a fixed depth, so it also omits production candidate retrieval, the positive-score
cutoff, final score rounding, the director cap and explanation generation. The original
production weights and constants were used without tuning on the test set.

## MovieLens results

The cutoff was **2016-03-22 08:26:11 UTC**. The source contains 100,836 ratings, 610 users
and 9,742 films. The split yielded 80,668 training ratings and 20,168 held-out ratings.
Of 521 users with sufficient training history, 27 had an eligible relevant held-out film.

| Method | Precision@10 | Recall@10 | NDCG@10 | Catalogue coverage |
| --- | ---: | ---: | ---: | ---: |
| CineMatch | 0.01481 | 0.00168 | 0.01753 | 3.06% |
| Popularity | 0.05185 | 0.03540 | 0.06096 | 0.85% |
| Random | 0.00370 | 0.00066 | 0.00236 | 3.42% |

Popularity led on all three ranking metrics. CineMatch placed above random on all
three and recommended a wider range of films than popularity. The small scored cohort,
sparse relevance labels and exclusion of cold-start items limit generalization.

The run used Python 3.12.14. The GroupLens download hostname returned HTTP 403 in the
audit environment. The two CSVs were read from the
[pinned dataset mirror](https://github.com/smanihwr/ml-latest-small/tree/ba3cd91761e54faa64483456b619d1a1f4d70971)
and matched the parsed rows of a
[second mirror](https://github.com/abdurahman02/ml-latest-small/tree/2034b4818f0834512c624d3d6ce54e760b2796b0).
The first mirror's raw file SHA-256 hashes were:

```text
c47b783f23eb304413307e1bb05335e427737da20ec8d3c0e96335567dd5f3dc  movies.csv
80da8b3393dae325bbba5a31f291a6ba55d8d4f4396de3c456f2c1635b1b70e8  ratings.csv
```
