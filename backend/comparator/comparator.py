"""Reusable type-aware output comparator with floating-point tolerance support."""

import math
from typing import Any, Tuple


class OutputComparator:
    """
    Compares actual function return values against expected JSON values.

    Comparison rules:
    - Booleans are strictly distinguished from integers (True != 1, False != 0).
    - None matches only None.
    - Integers compare exact unless compared against a float with float tolerance.
    - Floats (and int-vs-float pairs) use configurable absolute & relative tolerance
      via math.isclose(actual, expected, rel_tol=float_tolerance, abs_tol=float_tolerance).
      NaN and Inf are handled explicitly.
    - Strings compare exact.
    - Lists/tuples compare element-by-element preserving order by default, or sorted
      canonically if `order_insensitive=True` is configured on the problem.
    - Dictionaries compare key sets strictly and values recursively.
    """

    def __init__(
        self, float_tolerance: float = 1e-6, order_insensitive: bool = False
    ) -> None:
        self.float_tolerance = float(float_tolerance)
        self.order_insensitive = bool(order_insensitive)

    def compare(self, actual: Any, expected: Any, path: str = "root") -> Tuple[bool, str]:
        """Return (matched, explanation) for actual vs expected values."""
        # None handling
        if expected is None or actual is None:
            if actual is expected:
                return True, ""
            return False, f"At {path}: expected {expected!r}, got {actual!r}."

        # Strict boolean separation (in Python, isinstance(True, int) is True)
        if isinstance(expected, bool) or isinstance(actual, bool):
            if isinstance(expected, bool) and isinstance(actual, bool):
                if actual == expected:
                    return True, ""
                return False, f"At {path}: expected {expected!r}, got {actual!r}."
            return False, (
                f"At {path}: type mismatch (expected {type(expected).__name__}, "
                f"got {type(actual).__name__})."
            )

        # Numeric handling (int and float)
        if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
            if isinstance(expected, int) and isinstance(actual, int):
                if actual == expected:
                    return True, ""
                return False, f"At {path}: expected {expected}, got {actual}."

            # At least one is float -> tolerance comparison
            if math.isnan(actual) or math.isnan(expected):
                if math.isnan(actual) and math.isnan(expected):
                    return True, ""
                return False, f"At {path}: expected {expected}, got {actual}."
            if math.isinf(actual) or math.isinf(expected):
                if actual == expected:
                    return True, ""
                return False, f"At {path}: expected {expected}, got {actual}."

            if math.isclose(
                float(actual),
                float(expected),
                rel_tol=self.float_tolerance,
                abs_tol=self.float_tolerance,
            ):
                return True, ""
            return (
                False,
                f"At {path}: expected {expected} (tol={self.float_tolerance}), got {actual}.",
            )

        # Strings
        if isinstance(expected, str) and isinstance(actual, str):
            if actual == expected:
                return True, ""
            return False, f"At {path}: expected {expected!r}, got {actual!r}."

        # Sequences (list / tuple normalized to list semantics)
        if isinstance(expected, (list, tuple)) and isinstance(actual, (list, tuple)):
            if len(actual) != len(expected):
                return (
                    False,
                    f"At {path}: expected length {len(expected)}, got {len(actual)}.",
                )
            if self.order_insensitive:
                # Try greedy bipartite matching using recursive compare
                used = [False] * len(actual)
                for idx_e, exp_item in enumerate(expected):
                    found = False
                    for idx_a, act_item in enumerate(actual):
                        if not used[idx_a]:
                            ok, _ = self.compare(act_item, exp_item, f"{path}[{idx_e}]")
                            if ok:
                                used[idx_a] = True
                                found = True
                                break
                    if not found:
                        return (
                            False,
                            f"At {path}: missing expected element {exp_item!r} in unordered list.",
                        )
                return True, ""

            for idx, (act_item, exp_item) in enumerate(zip(actual, expected)):
                ok, reason = self.compare(act_item, exp_item, f"{path}[{idx}]")
                if not ok:
                    return False, reason
            return True, ""

        # Dictionaries
        if isinstance(expected, dict) and isinstance(actual, dict):
            exp_keys = set(expected.keys())
            act_keys = set(actual.keys())
            if exp_keys != act_keys:
                missing = sorted(map(str, exp_keys - act_keys))
                extra = sorted(map(str, act_keys - exp_keys))
                return (
                    False,
                    f"At {path}: key mismatch (missing={missing}, extra={extra}).",
                )
            for key in expected:
                ok, reason = self.compare(actual[key], expected[key], f"{path}.{key}")
                if not ok:
                    return False, reason
            return True, ""

        return (
            False,
            f"At {path}: type mismatch (expected {type(expected).__name__}, "
            f"got {type(actual).__name__}).",
        )


def compare_outputs(
    actual: Any,
    expected: Any,
    float_tolerance: float = 1e-6,
    order_insensitive: bool = False,
) -> Tuple[bool, str]:
    """Convenience wrapper around OutputComparator.compare."""
    return OutputComparator(
        float_tolerance=float_tolerance, order_insensitive=order_insensitive
    ).compare(actual, expected)
