import unittest

from evaluate_recommender import Rating, ranking_metrics, split_ratings, training_priors


class EvaluationTests(unittest.TestCase):
    def test_one_cutoff_excludes_later_ratings_for_all_users(self):
        rows = [
            Rating(1, 1, 6, 10),
            Rating(2, 2, 7, 20),
            Rating(1, 3, 5, 30),
            Rating(2, 3, 10, 40),
            Rating(1, 4, 9, 40),
        ]
        cutoff, train, test = split_ratings(rows)
        self.assertEqual(cutoff, 40)
        self.assertEqual(train, {1: {1: 6, 3: 5}, 2: {2: 7}})
        self.assertEqual(test, {1: {4: 9}, 2: {3: 10}})
        counts, priors = training_priors(train)
        self.assertEqual(counts, {1: 1, 2: 1, 3: 1})
        self.assertNotIn(4, priors)
        self.assertLess(priors[3], 0)

    def test_metrics_discount_rank_and_use_full_relevance_denominator(self):
        precision, recall, ndcg = ranking_metrics([3, 2], {1, 2}, 10)
        self.assertEqual(precision, 0.1)
        self.assertEqual(recall, 0.5)
        self.assertAlmostEqual(ndcg, 0.386852807)
