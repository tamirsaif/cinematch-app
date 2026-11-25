# Recommender evaluation

`evaluate_recommender.py` re-implements the taste-profile and recommendation formulas
from `src/algorithms/` in Python (standard library only) and evaluates them offline.

```bash
# Check the code with generated users whose tastes are known (no download):
python3 notebooks/evaluate_recommender.py --synthetic

# Real evaluation on MovieLens "latest-small" (download and unzip it first from
# https://grouplens.org/datasets/movielens/latest/):
python3 notebooks/evaluate_recommender.py --data ~/Downloads/ml-latest-small
```

The file uses `# %%` cell markers, so VS Code (or Jupyter with Jupytext) opens it as a
notebook.

Why MovieLens and not our TMDB data: TMDB's API terms forbid using TMDB content to
train or validate ML systems without a written agreement. MovieLens is published for
research use.

## Synthetic sanity check (2026-11-24)

| method     | precision@10 | recall@10 | NDCG@10 | coverage |
| ---------- | ------------ | --------- | ------- | -------- |
| cinematch  | 0.018        | 0.043     | 0.029   | 95.8%    |
| popularity | 0.005        | 0.010     | 0.008   | 2.1%     |
| random     | 0.005        | 0.008     | 0.009   | 95.8%    |

On synthetic users with known genre preferences the content model beats both baselines
by about 3.5× on NDCG, which shows the pipeline works. Absolute numbers are low because
each user's held-out ratings cover a small part of an 800-film catalogue. MovieLens
results are still to be recorded.
