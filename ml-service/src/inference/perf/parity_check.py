"""Embedding parity verification between reference and exported inference backends."""

from __future__ import annotations

import numpy as np
from pydantic import BaseModel, Field

from src.inference.perf.backends import IInferenceBackend


class ParityResult(BaseModel):
    num_samples: int = Field(ge=1)
    mean_cosine: float
    min_cosine: float
    threshold: float
    passed: bool


def _row_cosine(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    a_f = np.asarray(a, dtype=np.float32)
    b_f = np.asarray(b, dtype=np.float32)
    a_norm = np.linalg.norm(a_f, axis=1, keepdims=True)
    b_norm = np.linalg.norm(b_f, axis=1, keepdims=True)
    a_unit = a_f / np.maximum(a_norm, 1e-12)
    b_unit = b_f / np.maximum(b_norm, 1e-12)
    return np.sum(a_unit * b_unit, axis=1)


def check_embedding_parity(
    reference_backend: IInferenceBackend,
    candidate_backend: IInferenceBackend,
    crops: np.ndarray,
    *,
    batch_size: int = 32,
    threshold: float = 0.999,
) -> ParityResult:
    """Compare embeddings across all crops; requires mean cosine >= 0.999."""
    if len(crops) == 0:
        raise ValueError("crops must not be empty")

    cosines: list[np.ndarray] = []
    for start in range(0, len(crops), batch_size):
        chunk = crops[start : start + batch_size]
        ref_out = reference_backend.predict(chunk)
        cand_out = candidate_backend.predict(chunk)
        cosines.append(_row_cosine(ref_out, cand_out))

    all_cos = np.concatenate(cosines, axis=0)
    mean_cos = float(np.mean(all_cos))
    min_cos = float(np.min(all_cos))
    return ParityResult(
        num_samples=int(len(crops)),
        mean_cosine=round(mean_cos, 6),
        min_cosine=round(min_cos, 6),
        threshold=threshold,
        passed=mean_cos >= threshold,
    )
