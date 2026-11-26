"""Initial sample data generator for CodeJudge Engine (9 problems, demo users, sample submissions)."""

from typing import Any, Dict, List


def get_initial_users() -> List[Dict[str, Any]]:
    """Return initial demo instructor and student accounts."""
    return [
        {
            "id": "inst_1",
            "name": "Prof. Maya Lin",
            "email": "maya.lin@codejudge.edu",
            "role": "INSTRUCTOR",
            "section": "CS-101 Algorithms",
        },
        {
            "id": "stud_1",
            "name": "Alex Rivera",
            "email": "alex.rivera@codejudge.edu",
            "role": "STUDENT",
            "section": "CS-101 Section A",
        },
        {
            "id": "stud_2",
            "name": "Priya Nair",
            "email": "priya.nair@codejudge.edu",
            "role": "STUDENT",
            "section": "CS-101 Section B",
        },
    ]


def get_initial_problems() -> List[Dict[str, Any]]:
    """Return 9 realistic sample problems covering Easy, Medium, and Hard difficulty."""
    return [
        {
            "id": "prob_two_sum",
            "title": "Two Sum",
            "description": "Find indices of two numbers in an array that add up to a given target.",
            "markdown_statement": (
                "Given an array of integers `nums` and an integer `target`, return the **indices** of the two numbers such that they add up to `target`.\n\n"
                "You may assume that each input would have **exactly one solution**, and you may not use the same element twice.\n\n"
                "Return the pair of indices as a list `[i, j]` with `i < j`."
            ),
            "difficulty": "Easy",
            "tags": ["Arrays", "Hash Table"],
            "function_name": "two_sum",
            "function_signature": "def two_sum(nums, target):",
            "starter_code": "def two_sum(nums, target):\n    # Return [i, j] where nums[i] + nums[j] == target\n    pass\n",
            "constraints": "2 <= len(nums) <= 10^4; -10^9 <= nums[i], target <= 10^9; Exactly one valid answer exists.",
            "input_description": "nums (list[int]): list of integers; target (int): target sum.",
            "output_description": "list[int]: two zero-based indices [i, j] with i < j.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T09:00:00Z",
            "updated_at": "2026-10-01T09:00:00Z",
            "sample_tests": [
                {
                    "id": "tc_ts_s1",
                    "input_args": [[2, 7, 11, 15], 9],
                    "expected_output": [0, 1],
                    "description": "Basic positive numbers",
                    "test_type": "sample",
                },
                {
                    "id": "tc_ts_s2",
                    "input_args": [[3, 2, 4], 6],
                    "expected_output": [1, 2],
                    "description": "Non-first pair matches target",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_ts_h1",
                    "input_args": [[3, 3], 6],
                    "expected_output": [0, 1],
                    "description": "Duplicate values summing to target",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_ts_h2",
                    "input_args": [[-3, 4, 3, 90], 0],
                    "expected_output": [0, 2],
                    "description": "Negative and positive numbers summing to zero",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_ts_h3",
                    "input_args": [[1, 5, 8, 12, 20, 35], 47],
                    "expected_output": [3, 5],
                    "description": "Larger sorted array",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_reverse_string",
            "title": "Reverse String",
            "description": "Return a reversed copy of the input string.",
            "markdown_statement": (
                "Write a function `reverse_string(s)` that takes a string `s` and returns a new string with all characters in **reverse order**.\n\n"
                "### Examples\n"
                "- `reverse_string(\"hello\")` -> `\"olleh\"`\n"
                "- `reverse_string(\"\")` -> `\"\"`"
            ),
            "difficulty": "Easy",
            "tags": ["Strings", "Two Pointers"],
            "function_name": "reverse_string",
            "function_signature": "def reverse_string(s):",
            "starter_code": "def reverse_string(s):\n    # Return the reversed string\n    pass\n",
            "constraints": "0 <= len(s) <= 10^5; s contains printable ASCII or Unicode characters.",
            "input_description": "s (str): input string.",
            "output_description": "str: reversed string.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T09:10:00Z",
            "updated_at": "2026-10-01T09:10:00Z",
            "sample_tests": [
                {
                    "id": "tc_rs_s1",
                    "input_args": ["hello"],
                    "expected_output": "olleh",
                    "description": "Standard lowercase word",
                    "test_type": "sample",
                },
                {
                    "id": "tc_rs_s2",
                    "input_args": ["CodeJudge"],
                    "expected_output": "egduJedoC",
                    "description": "Mixed case string",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_rs_h1",
                    "input_args": [""],
                    "expected_output": "",
                    "description": "Empty string edge case",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_rs_h2",
                    "input_args": ["a"],
                    "expected_output": "a",
                    "description": "Single character string",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_rs_h3",
                    "input_args": ["race car!"],
                    "expected_output": "!rac ecar",
                    "description": "Spaces and punctuation",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_palindrome_check",
            "title": "Palindrome Check",
            "description": "Determine whether a string reads the same forward and backward ignoring non-alphanumeric characters.",
            "markdown_statement": (
                "A phrase is a **palindrome** if, after converting all uppercase letters into lowercase letters and removing all non-alphanumeric characters, it reads the same forward and backward.\n\n"
                "Alphanumeric characters include letters and numbers.\n\n"
                "Return `True` if `s` is a palindrome, or `False` otherwise."
            ),
            "difficulty": "Easy",
            "tags": ["Strings", "Two Pointers"],
            "function_name": "is_palindrome",
            "function_signature": "def is_palindrome(s):",
            "starter_code": "def is_palindrome(s):\n    # Return True if s is a palindrome, False otherwise\n    pass\n",
            "constraints": "0 <= len(s) <= 10^5; Return a Python boolean (True or False).",
            "input_description": "s (str): input phrase.",
            "output_description": "bool: True if palindrome, False otherwise.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T09:20:00Z",
            "updated_at": "2026-10-01T09:20:00Z",
            "sample_tests": [
                {
                    "id": "tc_pal_s1",
                    "input_args": ["A man, a plan, a canal: Panama"],
                    "expected_output": True,
                    "description": "Classic phrase with punctuation",
                    "test_type": "sample",
                },
                {
                    "id": "tc_pal_s2",
                    "input_args": ["race a car"],
                    "expected_output": False,
                    "description": "Non-palindrome phrase",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_pal_h1",
                    "input_args": [" "],
                    "expected_output": True,
                    "description": "Whitespace only is a valid empty palindrome",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_pal_h2",
                    "input_args": ["0P"],
                    "expected_output": False,
                    "description": "Alphanumeric digit + letter mismatch",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_pal_h3",
                    "input_args": ["12321"],
                    "expected_output": True,
                    "description": "Numeric palindrome",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_factorial",
            "title": "Factorial",
            "description": "Compute n! (the factorial of a non-negative integer n).",
            "markdown_statement": (
                "Given a non-negative integer `n`, return the factorial `n!`.\n\n"
                "By definition:\n"
                "- `0! = 1`\n"
                "- `n! = n * (n - 1) * ... * 1` for `n >= 1`."
            ),
            "difficulty": "Easy",
            "tags": ["Math", "Recursion"],
            "function_name": "factorial",
            "function_signature": "def factorial(n):",
            "starter_code": "def factorial(n):\n    # Return n!\n    pass\n",
            "constraints": "0 <= n <= 20.",
            "input_description": "n (int): non-negative integer.",
            "output_description": "int: n factorial.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T09:30:00Z",
            "updated_at": "2026-10-01T09:30:00Z",
            "sample_tests": [
                {
                    "id": "tc_fac_s1",
                    "input_args": [5],
                    "expected_output": 120,
                    "description": "5! = 120",
                    "test_type": "sample",
                },
                {
                    "id": "tc_fac_s2",
                    "input_args": [0],
                    "expected_output": 1,
                    "description": "Base case 0! = 1",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_fac_h1",
                    "input_args": [1],
                    "expected_output": 1,
                    "description": "Boundary 1! = 1",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_fac_h2",
                    "input_args": [10],
                    "expected_output": 3628800,
                    "description": "Medium factorial",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_fac_h3",
                    "input_args": [12],
                    "expected_output": 479001600,
                    "description": "Larger integer boundary",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_max_in_list",
            "title": "Maximum Number in List",
            "description": "Return the largest integer in a list, or None when the list is empty.",
            "markdown_statement": (
                "Write a function `find_max(nums)` that returns the **maximum value** in a list of integers `nums`.\n\n"
                "If `nums` is empty (`[]`), return `None`."
            ),
            "difficulty": "Easy",
            "tags": ["Arrays", "Iteration"],
            "function_name": "find_max",
            "function_signature": "def find_max(nums):",
            "starter_code": "def find_max(nums):\n    # Return the maximum number or None if nums is empty\n    pass\n",
            "constraints": "0 <= len(nums) <= 10^4; -10^9 <= nums[i] <= 10^9.",
            "input_description": "nums (list[int]): possibly empty list of integers.",
            "output_description": "int | None: largest integer in nums, or None if empty.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T09:40:00Z",
            "updated_at": "2026-10-01T09:40:00Z",
            "sample_tests": [
                {
                    "id": "tc_max_s1",
                    "input_args": [[4, 1, 9, 2, 7]],
                    "expected_output": 9,
                    "description": "Mixed positive integers",
                    "test_type": "sample",
                },
                {
                    "id": "tc_max_s2",
                    "input_args": [[]],
                    "expected_output": None,
                    "description": "Empty list returns None",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_max_h1",
                    "input_args": [[-10, -3, -50, -1]],
                    "expected_output": -1,
                    "description": "All negative numbers",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_max_h2",
                    "input_args": [[42]],
                    "expected_output": 42,
                    "description": "Single element list",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_max_h3",
                    "input_args": [[0, 0, 0]],
                    "expected_output": 0,
                    "description": "All zeros",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_fibonacci",
            "title": "Fibonacci Number",
            "description": "Compute the n-th Fibonacci number efficiently.",
            "markdown_statement": (
                "The **Fibonacci sequence** is defined as:\n"
                "- `F(0) = 0`\n"
                "- `F(1) = 1`\n"
                "- `F(n) = F(n - 1) + F(n - 2)` for `n >= 2`.\n\n"
                "Given `n`, return `F(n)`. Avoid exponential naive recursion so larger inputs pass within the time limit."
            ),
            "difficulty": "Medium",
            "tags": ["Dynamic Programming", "Math"],
            "function_name": "fibonacci",
            "function_signature": "def fibonacci(n):",
            "starter_code": "def fibonacci(n):\n    # Return the n-th Fibonacci number\n    pass\n",
            "constraints": "0 <= n <= 50.",
            "input_description": "n (int): sequence index.",
            "output_description": "int: F(n).",
            "time_limit": 1.5,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T09:50:00Z",
            "updated_at": "2026-10-01T09:50:00Z",
            "sample_tests": [
                {
                    "id": "tc_fib_s1",
                    "input_args": [6],
                    "expected_output": 8,
                    "description": "F(6) = 8",
                    "test_type": "sample",
                },
                {
                    "id": "tc_fib_s2",
                    "input_args": [0],
                    "expected_output": 0,
                    "description": "Base case F(0) = 0",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_fib_h1",
                    "input_args": [1],
                    "expected_output": 1,
                    "description": "Base case F(1) = 1",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_fib_h2",
                    "input_args": [15],
                    "expected_output": 610,
                    "description": "Medium Fibonacci index",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_fib_h3",
                    "input_args": [35],
                    "expected_output": 9227465,
                    "description": "Performance test for iterative/memoized DP",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_valid_parentheses",
            "title": "Valid Parentheses",
            "description": "Verify whether a string of brackets is properly opened and closed.",
            "markdown_statement": (
                "Given a string `s` containing only the characters `'('`, `')'`, `'{'`, `'}'`, `'['`, and `']'`, determine if the input string is **valid**.\n\n"
                "An input string is valid if:\n"
                "1. Open brackets must be closed by the same type of brackets.\n"
                "2. Open brackets must be closed in the correct order.\n"
                "3. Every close bracket has a corresponding open bracket of the same type."
            ),
            "difficulty": "Medium",
            "tags": ["Stack", "Strings"],
            "function_name": "is_valid_parentheses",
            "function_signature": "def is_valid_parentheses(s):",
            "starter_code": "def is_valid_parentheses(s):\n    # Return True if brackets are balanced, False otherwise\n    pass\n",
            "constraints": "0 <= len(s) <= 10^4; s consists only of '()[]{}'.",
            "input_description": "s (str): bracket string.",
            "output_description": "bool: True if valid, False otherwise.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T10:00:00Z",
            "updated_at": "2026-10-01T10:00:00Z",
            "sample_tests": [
                {
                    "id": "tc_vp_s1",
                    "input_args": ["()[]{}"],
                    "expected_output": True,
                    "description": "Sequential valid bracket pairs",
                    "test_type": "sample",
                },
                {
                    "id": "tc_vp_s2",
                    "input_args": ["(]"],
                    "expected_output": False,
                    "description": "Mismatched bracket types",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_vp_h1",
                    "input_args": [""],
                    "expected_output": True,
                    "description": "Empty bracket string is valid",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_vp_h2",
                    "input_args": ["({[]})"],
                    "expected_output": True,
                    "description": "Deeply nested valid brackets",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_vp_h3",
                    "input_args": ["([)]"],
                    "expected_output": False,
                    "description": "Interleaved invalid nesting",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_vp_h4",
                    "input_args": ["((("],
                    "expected_output": False,
                    "description": "Unclosed opening brackets",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_binary_search",
            "title": "Binary Search",
            "description": "Find the index of target in a sorted list using O(log n) binary search.",
            "markdown_statement": (
                "Given a sorted (in ascending order) integer array `nums` of `n` elements and a `target` value, write a function to search `target` in `nums`.\n\n"
                "If `target` exists, return its **index**. Otherwise, return `-1`."
            ),
            "difficulty": "Medium",
            "tags": ["Binary Search", "Arrays"],
            "function_name": "binary_search",
            "function_signature": "def binary_search(nums, target):",
            "starter_code": "def binary_search(nums, target):\n    # Return index of target in sorted nums, or -1\n    pass\n",
            "constraints": "0 <= len(nums) <= 10^4; nums is sorted ascending with distinct integers.",
            "input_description": "nums (list[int]): sorted list; target (int): value to locate.",
            "output_description": "int: zero-based index or -1 if absent.",
            "time_limit": 2.0,
            "float_tolerance": 1e-6,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T10:10:00Z",
            "updated_at": "2026-10-01T10:10:00Z",
            "sample_tests": [
                {
                    "id": "tc_bs_s1",
                    "input_args": [[-1, 0, 3, 5, 9, 12], 9],
                    "expected_output": 4,
                    "description": "Target found in middle-right",
                    "test_type": "sample",
                },
                {
                    "id": "tc_bs_s2",
                    "input_args": [[-1, 0, 3, 5, 9, 12], 2],
                    "expected_output": -1,
                    "description": "Target not in array",
                    "test_type": "sample",
                },
            ],
            "hidden_tests": [
                {
                    "id": "tc_bs_h1",
                    "input_args": [[], 5],
                    "expected_output": -1,
                    "description": "Empty array edge case",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_bs_h2",
                    "input_args": [[7], 7],
                    "expected_output": 0,
                    "description": "Single element match",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_bs_h3",
                    "input_args": [[1, 3, 5, 7, 9, 11], 1],
                    "expected_output": 0,
                    "description": "Leftmost boundary element",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_bs_h4",
                    "input_args": [[1, 3, 5, 7, 9, 11], 11],
                    "expected_output": 5,
                    "description": "Rightmost boundary element",
                    "test_type": "hidden",
                },
            ],
        },
        {
            "id": "prob_mean_variance",
            "title": "Dataset Summary Statistics",
            "description": "Compute mean and population variance of numeric samples as a structured dictionary.",
            "markdown_statement": (
                "Given a non-empty list of numbers `values`, compute both the **arithmetic mean** and **population variance**, returning a dictionary:\n\n"
                "```python\n"
                "{\"mean\": <float>, \"variance\": <float>, \"count\": <int>}\n"
                "```\n\n"
                "Floating-point outputs are compared within a tolerance of `1e-5`."
            ),
            "difficulty": "Hard",
            "tags": ["Math", "Statistics", "Dictionaries"],
            "function_name": "summarize_stats",
            "function_signature": "def summarize_stats(values):",
            "starter_code": "def summarize_stats(values):\n    # Return {'mean': ..., 'variance': ..., 'count': ...}\n    pass\n",
            "constraints": "1 <= len(values) <= 10^4; values contains ints or floats.",
            "input_description": "values (list[float | int]): non-empty list of numeric values.",
            "output_description": "dict: keys 'mean' (float), 'variance' (float), 'count' (int).",
            "time_limit": 2.0,
            "float_tolerance": 1e-5,
            "order_insensitive": False,
            "published": True,
            "created_at": "2026-10-01T10:20:00Z",
            "updated_at": "2026-10-01T10:20:00Z",
            "sample_tests": [
                {
                    "id": "tc_mv_s1",
                    "input_args": [[2, 4, 4, 4, 5, 5, 7, 9]],
                    "expected_output": {"mean": 5.0, "variance": 4.0, "count": 8},
                    "description": "Standard integer dataset",
                    "test_type": "sample",
                }
            ],
            "hidden_tests": [
                {
                    "id": "tc_mv_h1",
                    "input_args": [[10.0]],
                    "expected_output": {"mean": 10.0, "variance": 0.0, "count": 1},
                    "description": "Single floating-point value has zero variance",
                    "test_type": "hidden",
                },
                {
                    "id": "tc_mv_h2",
                    "input_args": [[1.5, 2.5, 3.5]],
                    "expected_output": {"mean": 2.5, "variance": 0.6666666667, "count": 3},
                    "description": "Floating-point tolerance check",
                    "test_type": "hidden",
                },
            ],
        },
    ]


def get_initial_submissions() -> List[Dict[str, Any]]:
    """Return initial sample submissions demonstrating all 5 primary final verdicts."""
    return [
        {
            "id": "sub_demo_acc",
            "student_id": "stud_1",
            "student_name": "Alex Rivera",
            "problem_id": "prob_two_sum",
            "problem_title": "Two Sum",
            "code": (
                "def two_sum(nums, target):\n"
                "    seen = {}\n"
                "    for idx, val in enumerate(nums):\n"
                "        need = target - val\n"
                "        if need in seen:\n"
                "            return [seen[need], idx]\n"
                "        seen[val] = idx\n"
            ),
            "submitted_at": "2026-10-15T14:10:00Z",
            "verdict": "Accepted",
            "execution_time_ms": 42.5,
            "passed_count": 5,
            "total_count": 5,
            "error_message": "",
            "summary_message": "Accepted: All 5 test cases passed.",
            "test_results": [
                {
                    "test_index": 1,
                    "test_type": "sample",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 8.4,
                    "input_args": [[2, 7, 11, 15], 9],
                    "expected_output": [0, 1],
                    "actual_output": [0, 1],
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 2,
                    "test_type": "sample",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 8.1,
                    "input_args": [[3, 2, 4], 6],
                    "expected_output": [1, 2],
                    "actual_output": [1, 2],
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 3,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 8.5,
                    "input_args": [[3, 3], 6],
                    "expected_output": [0, 1],
                    "actual_output": [0, 1],
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 4,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 8.7,
                    "input_args": [[-3, 4, 3, 90], 0],
                    "expected_output": [0, 2],
                    "actual_output": [0, 2],
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 5,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 8.8,
                    "input_args": [[1, 5, 8, 12, 20, 35], 47],
                    "expected_output": [3, 5],
                    "actual_output": [3, 5],
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
            ],
        },
        {
            "id": "sub_demo_wa",
            "student_id": "stud_1",
            "student_name": "Alex Rivera",
            "problem_id": "prob_palindrome_check",
            "problem_title": "Palindrome Check",
            "code": (
                "def is_palindrome(s):\n"
                "    # Forgot to strip non-alphanumeric characters\n"
                "    cleaned = s.lower()\n"
                "    return cleaned == cleaned[::-1]\n"
            ),
            "submitted_at": "2026-10-15T14:22:00Z",
            "verdict": "Wrong Answer",
            "execution_time_ms": 38.2,
            "passed_count": 2,
            "total_count": 5,
            "error_message": "At root: expected True, got False.",
            "summary_message": "Wrong Answer on test 1 of 5.",
            "test_results": [
                {
                    "test_index": 1,
                    "test_type": "sample",
                    "passed": False,
                    "verdict": "Wrong Answer",
                    "execution_time_ms": 7.4,
                    "input_args": ["A man, a plan, a canal: Panama"],
                    "expected_output": True,
                    "actual_output": False,
                    "stdout": "",
                    "stderr": "",
                    "error": "At root: expected True, got False.",
                },
                {
                    "test_index": 2,
                    "test_type": "sample",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 7.5,
                    "input_args": ["race a car"],
                    "expected_output": False,
                    "actual_output": False,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 3,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 7.6,
                    "input_args": [" "],
                    "expected_output": True,
                    "actual_output": True,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 4,
                    "test_type": "hidden",
                    "passed": False,
                    "verdict": "Wrong Answer",
                    "execution_time_ms": 7.9,
                    "input_args": ["0P"],
                    "expected_output": False,
                    "actual_output": True,
                    "stdout": "",
                    "stderr": "",
                    "error": "At root: expected False, got True.",
                },
                {
                    "test_index": 5,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 7.8,
                    "input_args": ["12321"],
                    "expected_output": True,
                    "actual_output": True,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
            ],
        },
        {
            "id": "sub_demo_re",
            "student_id": "stud_1",
            "student_name": "Alex Rivera",
            "problem_id": "prob_max_in_list",
            "problem_title": "Maximum Number in List",
            "code": (
                "def find_max(nums):\n"
                "    # Fails on empty list\n"
                "    best = nums[0]\n"
                "    for x in nums:\n"
                "        if x > best:\n"
                "            best = x\n"
                "    return best\n"
            ),
            "submitted_at": "2026-10-15T14:35:00Z",
            "verdict": "Runtime Error",
            "execution_time_ms": 31.4,
            "passed_count": 4,
            "total_count": 5,
            "error_message": "IndexError: list index out of range",
            "summary_message": "Runtime Error on test 2 of 5.",
            "test_results": [
                {
                    "test_index": 1,
                    "test_type": "sample",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 6.1,
                    "input_args": [[4, 1, 9, 2, 7]],
                    "expected_output": 9,
                    "actual_output": 9,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 2,
                    "test_type": "sample",
                    "passed": False,
                    "verdict": "Runtime Error",
                    "execution_time_ms": 6.8,
                    "input_args": [[]],
                    "expected_output": None,
                    "actual_output": None,
                    "stdout": "",
                    "stderr": "IndexError: list index out of range",
                    "error": "IndexError: list index out of range",
                },
                {
                    "test_index": 3,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 6.2,
                    "input_args": [[-10, -3, -50, -1]],
                    "expected_output": -1,
                    "actual_output": -1,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 4,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 6.1,
                    "input_args": [[42]],
                    "expected_output": 42,
                    "actual_output": 42,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
                {
                    "test_index": 5,
                    "test_type": "hidden",
                    "passed": True,
                    "verdict": "Accepted",
                    "execution_time_ms": 6.2,
                    "input_args": [[0, 0, 0]],
                    "expected_output": 0,
                    "actual_output": 0,
                    "stdout": "",
                    "stderr": "",
                    "error": "",
                },
            ],
        },
        {
            "id": "sub_demo_se",
            "student_id": "stud_1",
            "student_name": "Alex Rivera",
            "problem_id": "prob_reverse_string",
            "problem_title": "Reverse String",
            "code": "def reverse_string(s)\n    return s[::-1]\n",
            "submitted_at": "2026-10-15T14:40:00Z",
            "verdict": "Syntax Error",
            "execution_time_ms": 0.0,
            "passed_count": 0,
            "total_count": 5,
            "error_message": "SyntaxError: expected ':' (line 1)",
            "summary_message": "Syntax Error on line 1: expected ':'",
            "test_results": [],
        },
        {
            "id": "sub_demo_tle",
            "student_id": "stud_1",
            "student_name": "Alex Rivera",
            "problem_id": "prob_fibonacci",
            "problem_title": "Fibonacci Number",
            "code": (
                "def fibonacci(n):\n"
                "    while True:\n"
                "        pass\n"
            ),
            "submitted_at": "2026-10-15T14:52:00Z",
            "verdict": "Time Limit Exceeded",
            "execution_time_ms": 1500.0,
            "passed_count": 0,
            "total_count": 5,
            "error_message": "Execution exceeded the 1.50s time limit.",
            "summary_message": "Time Limit Exceeded on test 1 of 5.",
            "test_results": [
                {
                    "test_index": 1,
                    "test_type": "sample",
                    "passed": False,
                    "verdict": "Time Limit Exceeded",
                    "execution_time_ms": 1500.0,
                    "input_args": [6],
                    "expected_output": 8,
                    "actual_output": None,
                    "stdout": "",
                    "stderr": "",
                    "error": "Execution exceeded the 1.50s time limit.",
                }
            ],
        },
        {
            "id": "sub_demo_stud2",
            "student_id": "stud_2",
            "student_name": "Priya Nair",
            "problem_id": "prob_factorial",
            "problem_title": "Factorial",
            "code": (
                "def factorial(n):\n"
                "    res = 1\n"
                "    for i in range(2, n + 1):\n"
                "        res *= i\n"
                "    return res\n"
            ),
            "submitted_at": "2026-10-15T15:05:00Z",
            "verdict": "Accepted",
            "execution_time_ms": 34.1,
            "passed_count": 5,
            "total_count": 5,
            "error_message": "",
            "summary_message": "Accepted: All 5 test cases passed.",
            "test_results": [],
        },
    ]
