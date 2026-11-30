# Evaluation Results

Phase 60 — Full rehearsal, demo and delivery.
All numeric cells are filled only from real measured runs. Cells marked **BLOCKED** have not been
measured; the reason and unblock condition are listed beneath each table.

---

## 1. Face model (ArcFace) — Phase 58

### 1.1 LFW verification accuracy

| Split | Accuracy (%) | σ (5 seeds) | 95 % CI |
|---|---|---|---|
| 10-fold mean | BLOCKED | BLOCKED | BLOCKED |

**BLOCKED** — LFW pairs file not downloaded. Unblock: `python eval/face.py --dataset lfw`.

### 1.2 IJB-C TAR at FAR

| FAR | TAR (%) | 95 % CI |
|---|---|---|
| 1 × 10⁻³ | BLOCKED | BLOCKED |
| 1 × 10⁻⁴ | BLOCKED | BLOCKED |

**BLOCKED** — IJB-C is a licensed dataset (NIST). Unblock: obtain licence, download, re-run
`python eval/face.py --dataset ijbc`.

---

## 2. Re-ID model (OSNet) — Phase 58

### 2.1 Market-1501

| Metric | Value | 95 % CI |
|---|---|---|
| Rank-1 (%) | BLOCKED | BLOCKED |
| mAP (%) | BLOCKED | BLOCKED |

**BLOCKED** — Market-1501 not downloaded. Unblock: `python eval/reid.py --dataset market1501`.

### 2.2 MSMT17

| Metric | Value | 95 % CI |
|---|---|---|
| Rank-1 (%) | BLOCKED | BLOCKED |
| mAP (%) | BLOCKED | BLOCKED |

**BLOCKED** — MSMT17 not downloaded. Unblock: `python eval/reid.py --dataset msmt17`.

### 2.3 Campus (your split)

| Metric | Value | 95 % CI |
|---|---|---|
| Rank-1 (%) | BLOCKED | BLOCKED |
| mAP (%) | BLOCKED | BLOCKED |
| Trail similarity AUC (same-day same-person) | BLOCKED | BLOCKED |
| Trail similarity AUC (different people) | BLOCKED | BLOCKED |

**BLOCKED** — Annotated campus split not collected (Phase 10 gate).

---

## 3. Fusion and calibration — Phase 59

### 3.1 Configurations A–D (identical test recordings)

| Config | Precision (%) | Recall (%) | F1 (%) | FMR@1% (%) | FMR@0.1% (%) | ECE (15-bin) | Brier |
|---|---|---|---|---|---|---|---|
| A — face only | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| B — Re-ID only | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| C — calibrated fusion | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| D — full method | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |

**BLOCKED** — Phase 10 consented annotated test recordings not collected.

### 3.2 Auto-verification tier (Config D)

| Metric | Value | 95 % CI |
|---|---|---|
| Auto-accept precision (%) | BLOCKED | BLOCKED |
| Precision lower bound — Clopper-Pearson (%) | BLOCKED | BLOCKED |
| Coverage (share automated, %) | BLOCKED | BLOCKED |
| Human workload (reviewer min / true candidate) | BLOCKED | BLOCKED |
| Override rate (%) | BLOCKED | BLOCKED |
| Day-gap precision drop (pp) | BLOCKED | BLOCKED |

---

## 4. Ablations — Phase 59

Baseline: Config D (full method). One component removed per row.

| Ablation | Precision drop (pp) | Recall drop (pp) | F1 drop (pp) | Notes |
|---|---|---|---|---|
| No temporal scoring | BLOCKED | BLOCKED | BLOCKED | |
| No plausibility scoring | BLOCKED | BLOCKED | BLOCKED | |
| No calibration | BLOCKED | BLOCKED | BLOCKED | |
| No hard-negative filter | BLOCKED | BLOCKED | BLOCKED | |
| No corroboration gate | BLOCKED | BLOCKED | BLOCKED | |
| No pose weighting | BLOCKED | BLOCKED | BLOCKED | |
| No per-camera normalisation | BLOCKED | BLOCKED | BLOCKED | |
| No trail similarity | BLOCKED | BLOCKED | BLOCKED | |
| No clock-offset correction | BLOCKED | BLOCKED | BLOCKED | |

---

## 5. Tracking and latency — Phase 59

| Metric | Value | Dataset / condition |
|---|---|---|
| IDF1 (%) | BLOCKED | Phase 10 annotated clips |
| MOTA (%) | BLOCKED | Phase 10 annotated clips |
| Time-to-alert p50 (s) | BLOCKED | Live capture |
| Time-to-alert p95 (s) | BLOCKED | Live capture; budget ≤ 5 s |
| False alerts / camera-hour | BLOCKED | Phase 10 clips |
| Reviewer min / true candidate | BLOCKED | Phase 10 clips |

---

## 6. Scenario breakdown — Phase 59

| Scenario | Precision (%) | Recall (%) | Notes |
|---|---|---|---|
| Single camera, controlled lighting | BLOCKED | BLOCKED | |
| Multi-camera, indoor | BLOCKED | BLOCKED | |
| Multi-camera, outdoor | BLOCKED | BLOCKED | |
| Clothing change | BLOCKED | BLOCKED | |
| Look-alike pair | BLOCKED | BLOCKED | |
| Overnight / midnight crossing | BLOCKED | BLOCKED | |

---

## 7. Statistical summary

All results reported with:
- 5 random seeds; mean ± SD.
- 95 % bootstrap CI over identities (1000 resamples, `eval/stats.py`).
- Clopper-Pearson for binary rates.
- McNemar test with Holm-Bonferroni correction for pairwise Config comparisons (family α = 0.05).

No results have been filled because the annotated dataset and trained model weights have not been
collected (Phase 10 gate). Once collected, re-run:

```bash
# Individual model eval
python eval/face.py  --dataset lfw
python eval/reid.py  --dataset market1501 msmt17

# System eval (all configs, scenarios, ablations, stats)
python eval/run_system.py --config all
python eval/ablation.py
python eval/scenarios.py
python eval/stats.py

# Output
eval/results/        # CSV per config and scenario
mlruns/              # MLflow experiment logs
```

---

## 8. Known gaps from public benchmarks

- Expected Rank-1 on Market-1501 for OSNet-0.75: ~92–94 % (literature); expect 5–15 pp lower on
  campus cameras due to resolution, viewpoint, and clothing variation.
- Expected LFW accuracy for ArcFace-R50: ~99.7 %; expect 1–3 pp lower on constrained CCTV quality.
- Fusion AUC expected to outperform either modality alone by 2–5 pp on the campus split.

These numbers are from published literature (not measured on this system); they will be replaced when
real metrics are available.
