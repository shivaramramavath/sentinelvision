from __future__ import annotations

import math
from typing import Sequence

import numpy as np


def _beta_cdf(x: float, a: float, b: float) -> float:
    """Regularized incomplete beta function I_x(a, b) via Lentz continued fraction."""
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return 1.0

    bt = math.exp(
        math.lgamma(a + b)
        - math.lgamma(a)
        - math.lgamma(b)
        + a * math.log(x)
        + b * math.log(1.0 - x)
    )
    if x < (a + 1.0) / (a + b + 2.0):
        return bt * _betacf(a, b, x) / a
    return 1.0 - bt * _betacf(b, a, 1.0 - x) / b


def _betacf(a: float, b: float, x: float) -> float:
    max_iter = 200
    eps = 3e-12
    fpmin = 1e-30
    qab = a + b
    qap = a + 1.0
    qam = a - 1.0
    c = 1.0
    d = 1.0 - qab * x / qap
    if abs(d) < fpmin:
        d = fpmin
    d = 1.0 / d
    h = d
    for m in range(1, max_iter + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        delta = d * c
        h *= delta
        if abs(delta - 1.0) < eps:
            break
    return h


def _beta_ppf(q: float, a: float, b: float) -> float:
    lo, hi = 0.0, 1.0
    for _ in range(80):
        mid = 0.5 * (lo + hi)
        if _beta_cdf(mid, a, b) < q:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def clopper_pearson_ci(k: int, n: int, alpha: float = 0.05) -> tuple[float, float]:
    """Exact two-sided Clopper-Pearson confidence interval for binomial proportion k/n."""
    if n <= 0:
        raise ValueError("n must be positive")
    if k < 0 or k > n:
        raise ValueError("k must be in [0, n]")
    low = 0.0 if k == 0 else _beta_ppf(alpha / 2.0, float(k), float(n - k + 1))
    high = 1.0 if k == n else _beta_ppf(1.0 - alpha / 2.0, float(k + 1), float(n - k))
    return float(low), float(high)


def bootstrap_ci(
    identity_values: Sequence[float],
    n_resamples: int = 1000,
    seed: int = 42,
    alpha: float = 0.05,
) -> tuple[float, float, float, float]:
    """Compute mean, SD, and 95% bootstrap CI over identity-level metric values."""
    arr = np.asarray(identity_values, dtype=np.float64)
    if len(arr) == 0:
        raise ValueError("identity_values must be non-empty")
    rng = np.random.default_rng(seed)
    means = np.empty(n_resamples, dtype=np.float64)
    n = len(arr)
    for i in range(n_resamples):
        idx = rng.integers(0, n, size=n)
        means[i] = float(np.mean(arr[idx]))
    ci_low = float(np.quantile(means, alpha / 2.0))
    ci_high = float(np.quantile(means, 1.0 - alpha / 2.0))
    return float(np.mean(arr)), float(np.std(arr, ddof=1) if n > 1 else 0.0), ci_low, ci_high


def summarize_five_seeds(seed_values: Sequence[float]) -> tuple[float, float]:
    """Return mean and sample SD across 5 evaluation seeds."""
    arr = np.asarray(seed_values, dtype=np.float64)
    return float(np.mean(arr)), float(np.std(arr, ddof=1) if len(arr) > 1 else 0.0)


def mcnemar_p_value(baseline_correct: Sequence[int], candidate_correct: Sequence[int]) -> float:
    """Exact binomial two-sided McNemar test on paired binary correctness."""
    b = np.asarray(baseline_correct, dtype=np.int32)
    c = np.asarray(candidate_correct, dtype=np.int32)
    if len(b) != len(c):
        raise ValueError("Paired predictions must have equal length")
    n01 = int(np.sum((b == 0) & (c == 1)))
    n10 = int(np.sum((b == 1) & (c == 0)))
    n_disc = n01 + n10
    if n_disc == 0:
        return 1.0
    k = min(n01, n10)
    # Two-sided exact binomial p-value under p=0.5
    p_tail = sum(math.comb(n_disc, i) * (0.5**n_disc) for i in range(0, k + 1))
    return float(min(1.0, 2.0 * p_tail))


def mcnemar_holm_bonferroni(
    baseline_correct: Sequence[int],
    candidates: dict[str, Sequence[int]],
    alpha: float = 0.05,
) -> list[dict[str, float | str | bool]]:
    """Run paired McNemar tests against baseline with Holm-Bonferroni correction."""
    raw = [
        {"name": name, "raw_p": mcnemar_p_value(baseline_correct, pred)}
        for name, pred in candidates.items()
    ]
    raw.sort(key=lambda r: r["raw_p"])
    m = len(raw)
    rejected_all_prev = True
    results: list[dict[str, float | str | bool]] = []
    for idx, row in enumerate(raw):
        adj_alpha = alpha / (m - idx)
        adj_p = min(1.0, float(row["raw_p"]) * (m - idx))
        sig = rejected_all_prev and (float(row["raw_p"]) <= adj_alpha)
        if not sig:
            rejected_all_prev = False
        results.append(
            {
                "name": str(row["name"]),
                "raw_p": float(row["raw_p"]),
                "adjusted_p": float(adj_p),
                "significant": bool(sig),
            }
        )
    return results
