"""Unit tests for Re-ID datasets, PKSampler, and ReidAugmenter."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from src.training.reid.augment import ReidAugmenter
from src.training.reid.datasets import CampusDataset, ReIdSample, build_reid_dataset
from src.training.reid.samplers import PKSampler


def test_campus_dataset_and_pk_sampler(tmp_path: Path) -> None:
    manifest = {
        "splits": {
            "train": [
                {"path": f"img_{pid}_{k}.jpg", "pid": pid, "camId": (k % 2) + 1}
                for pid in range(4)
                for k in range(3)
            ]
        }
    }
    mpath = tmp_path / "campus.json"
    mpath.write_text(json.dumps(manifest), encoding="utf-8")

    ds = build_reid_dataset("campus", mpath)
    assert isinstance(ds, CampusDataset)
    samples = ds.samples("train")
    assert len(samples) == 12
    assert ds.num_identities("train") == 4

    sampler = PKSampler(samples, p=2, k=3, seed=42)
    batches = list(sampler)
    assert len(batches) == 2
    for batch in batches:
        assert len(batch) == 6
        pids = [samples[i].pid for i in batch]
        assert len(set(pids)) == 2


def test_reid_augmenter_outputs_normalized_tensor() -> None:
    img = np.full((128, 64, 3), 180, dtype=np.uint8)
    aug_train = ReidAugmenter(train=True, seed=7)
    aug_eval = ReidAugmenter(train=False)

    t_train = aug_train.preprocess(img)
    t_eval = aug_eval.preprocess(img)
    assert tuple(t_train.shape) == (3, 256, 128)
    assert tuple(t_eval.shape) == (3, 256, 128)
    assert isinstance(ReIdSample(Path("a.jpg"), 1, 1, "train").pid, int)
