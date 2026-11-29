"""PK batch sampler: P identities x K images per batch."""

from __future__ import annotations

import random
from collections import defaultdict
from collections.abc import Iterator

from src.training.reid.datasets import ReIdSample


class PKSampler:
    """Yields batches of indices with `p` distinct identities and `k` samples each."""

    def __init__(
        self,
        samples: list[ReIdSample],
        *,
        p: int = 16,
        k: int = 4,
        seed: int = 42,
    ) -> None:
        self._samples = samples
        self._p = max(1, p)
        self._k = max(1, k)
        self._seed = seed
        self._epoch = 0

        self._pid_to_indices: dict[int, list[int]] = defaultdict(list)
        for idx, s in enumerate(samples):
            self._pid_to_indices[s.pid].append(idx)
        self._pids = sorted(self._pid_to_indices.keys())

    def set_epoch(self, epoch: int) -> None:
        self._epoch = epoch

    def __len__(self) -> int:
        return max(1, len(self._pids) // self._p)

    def __iter__(self) -> Iterator[list[int]]:
        rng = random.Random(self._seed + self._epoch)
        if not self._pids:
            return

        pids = list(self._pids)
        rng.shuffle(pids)
        pool: dict[int, list[int]] = {}
        for pid in pids:
            idxs = list(self._pid_to_indices[pid])
            rng.shuffle(idxs)
            pool[pid] = idxs

        for start in range(0, len(pids), self._p):
            batch_pids = pids[start : start + self._p]
            if len(batch_pids) < self._p and len(pids) >= self._p:
                break
            batch: list[int] = []
            for pid in batch_pids:
                idxs = pool[pid]
                if len(idxs) >= self._k:
                    chosen = idxs[: self._k]
                else:
                    chosen = [rng.choice(idxs) for _ in range(self._k)]
                batch.extend(chosen)
            yield batch
