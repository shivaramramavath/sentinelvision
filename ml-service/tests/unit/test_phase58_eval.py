from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from eval.campus import CampusEvaluator  # noqa: E402
from eval.common.metrics import (  # noqa: E402
    BaseEvaluator,
    compute_cmc_map,
    compute_pair_similarity_summary,
    compute_roc_auc_tar_far,
    compute_verification_accuracy,
)
from eval.face import FaceEvaluator  # noqa: E402
from eval.reid import ReidEvaluator  # noqa: E402


def _make_vec(seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    v = rng.normal(size=16)
    return v / np.linalg.norm(v)


def test_verification_and_tar_at_far_metrics() -> None:
    scores = [0.95, 0.10, 0.90, 0.15, 0.85, 0.20, 0.80, 0.05]
    labels = [1, 0, 1, 0, 1, 0, 1, 0]
    acc = compute_verification_accuracy(scores, labels, num_folds=4)
    assert acc == 1.0

    tar = compute_roc_auc_tar_far(scores, labels, (1e-3, 1e-4))
    assert tar["tar_at_far_1e-03"] == 1.0
    assert tar["tar_at_far_1e-04"] == 1.0


def test_reid_cmc_map_excludes_same_camera() -> None:
    v1 = _make_vec(1)
    v2 = _make_vec(2)
    qf = np.stack([v1, v2])
    gf = np.stack([v1, v1 * 0.99, v2])
    r1, m_ap = compute_cmc_map(
        query_feats=qf,
        query_pids=[1, 2],
        query_camids=[1, 1],
        gallery_feats=gf,
        gallery_pids=[1, 1, 2],
        gallery_camids=[1, 2, 2],
    )
    assert r1 == 1.0
    assert m_ap == 1.0


def test_face_reid_and_campus_evaluators_polymorphic_and_deterministic(tmp_path: Path) -> None:
    # Prepare LFW fixture
    lfw_root = tmp_path / "lfw_ds"
    (lfw_root / "lfw" / "Alice").mkdir(parents=True)
    (lfw_root / "lfw" / "Bob").mkdir(parents=True)
    for p in [
        lfw_root / "lfw" / "Alice" / "Alice_0001.jpg",
        lfw_root / "lfw" / "Alice" / "Alice_0002.jpg",
        lfw_root / "lfw" / "Bob" / "Bob_0001.jpg",
        lfw_root / "lfw" / "Bob" / "Bob_0002.jpg",
    ]:
        p.write_bytes(b"img")
    (lfw_root / "pairs.txt").write_text(
        "1 2\nAlice 1 2\nBob 1 2\nAlice 1 Bob 1\nAlice 2 Bob 2\n",
        encoding="utf-8",
    )

    # Prepare Market-1501 fixture
    mkt = tmp_path / "market"
    (mkt / "query").mkdir(parents=True)
    (mkt / "bounding_box_test").mkdir(parents=True)
    for name in ["0001_c1s1_0001.jpg", "0002_c1s1_0001.jpg"]:
        (mkt / "query" / name).write_bytes(b"q")
    for name in ["0001_c2s1_0001.jpg", "0002_c2s1_0001.jpg"]:
        (mkt / "bounding_box_test" / name).write_bytes(b"g")

    # Prepare Campus manifest fixture
    campus_dir = tmp_path / "campus"
    campus_dir.mkdir()
    for fname in ["a1.jpg", "a2.jpg", "b1.jpg", "b2.jpg"]:
        (campus_dir / fname).write_bytes(b"c")
    manifest = campus_dir / "manifest.json"
    manifest.write_text(
        json.dumps(
            {
                "face_pairs": [
                    {"left": "a1.jpg", "right": "a2.jpg", "is_same": 1},
                    {"left": "b1.jpg", "right": "b2.jpg", "is_same": 1},
                    {"left": "a1.jpg", "right": "b1.jpg", "is_same": 0},
                    {"left": "a2.jpg", "right": "b2.jpg", "is_same": 0},
                ],
                "reid_query": [
                    {"path": "a1.jpg", "pid": 1, "camid": 1},
                    {"path": "b1.jpg", "pid": 2, "camid": 1},
                ],
                "reid_gallery": [
                    {"path": "a2.jpg", "pid": 1, "camid": 2},
                    {"path": "b2.jpg", "pid": 2, "camid": 2},
                ],
                "trail_pairs": {
                    "same_day": [{"left": "a1.jpg", "right": "a2.jpg"}],
                    "clothing_change": [{"left": "a1.jpg", "right": "a2.jpg"}],
                    "lookalikes": [{"left": "a1.jpg", "right": "b1.jpg"}],
                },
            }
        ),
        encoding="utf-8",
    )

    alice = _make_vec(10)
    bob = _make_vec(20)

    def fake_embed(path: Path) -> np.ndarray:
        s = path.name.lower()
        return alice if ("alice" in s or "0001_" in s or s.startswith("a")) else bob

    evaluators: list[BaseEvaluator] = [
        FaceEvaluator(lfw_dir=str(lfw_root), embed_fn=fake_embed, seed=42),
        ReidEvaluator(market1501_dir=str(mkt), embed_fn=fake_embed, seed=42),
        CampusEvaluator(
            manifest_path=str(manifest),
            face_embed_fn=fake_embed,
            reid_embed_fn=fake_embed,
            seed=42,
        ),
    ]

    run1 = [r.model_dump() for ev in evaluators for r in ev.evaluate()]
    run2 = [r.model_dump() for ev in evaluators for r in ev.evaluate()]
    assert run1 == run2
    assert any(r["dataset"] == "LFW" and r["value"] == 1.0 for r in run1)
    assert any(r["dataset"] == "Market-1501" and r["metric"] == "rank1" for r in run1)
    assert any(
        r["dataset"] == "Campus-Trail" and r["metric"] == "same_day_vs_lookalike_gap"
        for r in run1
    )

    summary = compute_pair_similarity_summary([0.9], [0.6], [0.2])
    assert round(summary["same_day_vs_lookalike_gap"], 4) == 0.7
