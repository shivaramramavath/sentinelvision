# ML Feasibility Decision Record

Status: **`BLOCKED`** — awaiting Phase 10 consented multi-day footage (`data/manifests/manifest.v1.json`), pinned model weights (`YOLO`, `SCRFD`, `ArcFace`, `OSNet`), and target GPU benchmarking.

## 1. Candidate Models Under Evaluation
- **Person Detector**: YOLO (pinned checkpoint TBD once weights downloaded)
- **Face Detector**: SCRFD
- **Face Embedder**: ArcFace (512-d L2-normalized)
- **Body Re-ID Embedder**: OSNet (512-d L2-normalized)

## 2. Decision Rules (To Be Applied When Unblocked)
1. **Re-ID-First Camera Rule**: If `tracks_with_usable_face_rate < 0.20` (under 20%) on an overhead or wide-angle camera in `gate_rates.csv`, configure that camera to emit Re-ID-first tracks and treat face matching as opportunistic.
2. **Thresholds**: Starting gate thresholds (`blur_var`, `min_body_height`, `max_abs_yaw_deg`, `min_face_width`) and cosine similarity operating ranges must trace directly to `gate_rates.csv` and `separability.csv` (AUC/EER per camera pair) from the validation split.
3. **Weak Re-ID Fallback**: If cross-camera Re-ID AUC/EER is weak (especially across multi-day clothing changes or look-alike pairs), evaluate stronger Re-ID backbones (e.g., `BoT` / `TransReID` / `CLIP-ReID`) and fine-tuning on consented `train` splits (Phase 38b) using the same `IEmbedder` harness.
4. **Hardware Sizing**: Derive cameras-per-GPU capacity from `benchmarks.csv` (`images_per_sec` and peak VRAM at batch sizes `1, 8, 16, 32` in FP32 and FP16, plus CPU fallback throughput).

## 3. Reproduction Commands (Once Phase 10 Manifest & Weights Exist)
```bash
python research/pipeline.py --manifest data/manifests/manifest.v1.json --out data/scratch/spike --fps 2
```
