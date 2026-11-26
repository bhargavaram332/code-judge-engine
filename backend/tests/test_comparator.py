"""Unit tests for OutputComparator."""

import unittest

from backend.comparator.comparator import OutputComparator, compare_outputs


class TestOutputComparator(unittest.TestCase):
    def test_integers_and_strings(self):
        ok, _ = compare_outputs(42, 42)
        self.assertTrue(ok)
        ok, _ = compare_outputs(42, 43)
        self.assertFalse(ok)
        ok, _ = compare_outputs("hello", "hello")
        self.assertTrue(ok)
        ok, _ = compare_outputs("hello", "Hello")
        self.assertFalse(ok)

    def test_booleans_strictly_separate_from_integers(self):
        ok, _ = compare_outputs(True, True)
        self.assertTrue(ok)
        ok, _ = compare_outputs(False, False)
        self.assertTrue(ok)
        ok, _ = compare_outputs(True, 1)
        self.assertFalse(ok)
        ok, _ = compare_outputs(False, 0)
        self.assertFalse(ok)

    def test_none_comparison(self):
        ok, _ = compare_outputs(None, None)
        self.assertTrue(ok)
        ok, _ = compare_outputs(None, 0)
        self.assertFalse(ok)
        ok, _ = compare_outputs([], None)
        self.assertFalse(ok)

    def test_lists_preserve_order_by_default(self):
        ok, _ = compare_outputs([1, 2, 3], [1, 2, 3])
        self.assertTrue(ok)
        ok, _ = compare_outputs([1, 3, 2], [1, 2, 3])
        self.assertFalse(ok)

        unordered = OutputComparator(order_insensitive=True)
        ok, _ = unordered.compare([1, 3, 2], [1, 2, 3])
        self.assertTrue(ok)

    def test_nested_dicts_and_lists(self):
        actual = {
            "user": "alex",
            "scores": [10, 20, {"bonus": True}],
            "meta": None,
        }
        expected = {
            "user": "alex",
            "scores": [10, 20, {"bonus": True}],
            "meta": None,
        }
        ok, reason = compare_outputs(actual, expected)
        self.assertTrue(ok, reason)

        mismatch = {
            "user": "alex",
            "scores": [10, 20, {"bonus": False}],
            "meta": None,
        }
        ok, _ = compare_outputs(mismatch, expected)
        self.assertFalse(ok)

    def test_float_tolerance(self):
        ok, _ = compare_outputs(0.1 + 0.2, 0.3, float_tolerance=1e-6)
        self.assertTrue(ok)
        ok, _ = compare_outputs(0.6666667, 2 / 3, float_tolerance=1e-5)
        self.assertTrue(ok)
        ok, _ = compare_outputs(0.67, 2 / 3, float_tolerance=1e-5)
        self.assertFalse(ok)


if __name__ == "__main__":
    unittest.main()
