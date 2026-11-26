"""Unit tests for the subprocess-based Python JudgeEngine."""

import glob
import os
import tempfile
import unittest

from backend.judge.runner import JudgeEngine
from backend.models.schemas import (
    VERDICT_ACCEPTED,
    VERDICT_RUNTIME_ERROR,
    VERDICT_SYNTAX_ERROR,
    VERDICT_TLE,
    VERDICT_WRONG_ANSWER,
)


class TestJudgeEngine(unittest.TestCase):
    def setUp(self):
        self.judge = JudgeEngine()
        self.sample_and_hidden = [
            {"input_args": [[2, 7, 11, 15], 9], "expected_output": [0, 1], "test_type": "sample"},
            {"input_args": [[3, 2, 4], 6], "expected_output": [1, 2], "test_type": "hidden"},
            {"input_args": [[3, 3], 6], "expected_output": [0, 1], "test_type": "hidden"},
        ]

    def test_accepted_solution(self):
        code = (
            "def two_sum(nums, target):\n"
            "    seen = {}\n"
            "    for i, x in enumerate(nums):\n"
            "        if target - x in seen:\n"
            "            return [seen[target - x], i]\n"
            "        seen[x] = i\n"
        )
        res = self.judge.evaluate(code, "two_sum", self.sample_and_hidden, time_limit=2.0)
        self.assertEqual(res["verdict"], VERDICT_ACCEPTED)
        self.assertEqual(res["passed_count"], 3)
        self.assertEqual(res["total_count"], 3)
        self.assertEqual(len(res["test_results"]), 3)

    def test_wrong_answer(self):
        code = "def two_sum(nums, target):\n    return [0, 0]\n"
        res = self.judge.evaluate(code, "two_sum", self.sample_and_hidden, time_limit=2.0)
        self.assertEqual(res["verdict"], VERDICT_WRONG_ANSWER)
        self.assertEqual(res["passed_count"], 0)
        self.assertEqual(res["total_count"], 3)
        self.assertIn("Wrong Answer on test 1 of 3", res["summary_message"])

    def test_runtime_error(self):
        code = "def two_sum(nums, target):\n    return nums[999]\n"
        res = self.judge.evaluate(code, "two_sum", self.sample_and_hidden, time_limit=2.0)
        self.assertEqual(res["verdict"], VERDICT_RUNTIME_ERROR)
        self.assertIn("IndexError", res["error_message"])

    def test_syntax_error(self):
        code = "def two_sum(nums, target)\n    return [0, 1]\n"
        res = self.judge.evaluate(code, "two_sum", self.sample_and_hidden, time_limit=2.0)
        self.assertEqual(res["verdict"], VERDICT_SYNTAX_ERROR)
        self.assertIn("SyntaxError", res["error_message"])

    def test_infinite_loop_triggers_timeout(self):
        code = "def two_sum(nums, target):\n    while True:\n        pass\n"
        res = self.judge.evaluate(code, "two_sum", self.sample_and_hidden, time_limit=0.4)
        self.assertEqual(res["verdict"], VERDICT_TLE)
        self.assertEqual(res["passed_count"], 0)
        self.assertEqual(res["total_count"], 3)

    def test_missing_function_handled(self):
        code = "def wrong_name(nums, target):\n    return [0, 1]\n"
        res = self.judge.evaluate(code, "two_sum", self.sample_and_hidden, time_limit=2.0)
        self.assertEqual(res["verdict"], VERDICT_RUNTIME_ERROR)
        self.assertIn("two_sum", res["error_message"])

    def test_nested_json_and_float_tolerance(self):
        tests = [
            {
                "input_args": [[1.5, 2.5, 3.5]],
                "expected_output": {"mean": 2.5, "variance": 0.6666666667, "ok": True},
                "test_type": "hidden",
            }
        ]
        code = (
            "def summarize(vals):\n"
            "    m = sum(vals) / len(vals)\n"
            "    v = sum((x - m) ** 2 for x in vals) / len(vals)\n"
            "    return {'mean': m, 'variance': v, 'ok': True}\n"
        )
        res = self.judge.evaluate(
            code, "summarize", tests, time_limit=2.0, float_tolerance=1e-5
        )
        self.assertEqual(res["verdict"], VERDICT_ACCEPTED)

    def test_temp_directory_cleaned_up(self):
        tmp_root = tempfile.gettempdir()
        before = set(glob.glob(os.path.join(tmp_root, "codejudge_*")))
        code = "def identity(x):\n    return x\n"
        tests = [{"input_args": [10], "expected_output": 10, "test_type": "sample"}]
        res = self.judge.evaluate(code, "identity", tests, time_limit=2.0)
        self.assertEqual(res["verdict"], VERDICT_ACCEPTED)
        after = set(glob.glob(os.path.join(tmp_root, "codejudge_*")))
        self.assertEqual(after - before, set())


if __name__ == "__main__":
    unittest.main()
