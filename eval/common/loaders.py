from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ImagePair:
    left_path: Path
    right_path: Path
    is_same: int


@dataclass(frozen=True)
class ReidSample:
    image_path: Path
    pid: int
    camid: int


class LfwPairsLoader:
    """Loads LFW verification pairs from `<root>/pairs.txt` and `<root>/lfw/`."""

    def load(self, root: str | Path) -> list[ImagePair]:
        base = Path(root)
        pairs_file = base / "pairs.txt"
        if not pairs_file.is_file():
            raise FileNotFoundError(
                f"BLOCKED: LFW pairs.txt not found at {pairs_file}. "
                "Download LFW and pass --lfw <path>."
            )
        pairs: list[ImagePair] = []
        lines = pairs_file.read_text(encoding="utf-8").splitlines()[1:]
        for line in lines:
            parts = line.strip().split()
            if len(parts) == 3:
                name, a, b = parts
                p1 = base / "lfw" / name / f"{name}_{int(a):04d}.jpg"
                p2 = base / "lfw" / name / f"{name}_{int(b):04d}.jpg"
                pairs.append(ImagePair(p1, p2, 1))
            elif len(parts) == 4:
                n1, a, n2, b = parts
                p1 = base / "lfw" / n1 / f"{n1}_{int(a):04d}.jpg"
                p2 = base / "lfw" / n2 / f"{n2}_{int(b):04d}.jpg"
                pairs.append(ImagePair(p1, p2, 0))
        return pairs


class IjbcLoader:
    """Loads licensed IJB-C verification pairs from `<root>/pairs.csv`."""

    def load(self, root: str | Path) -> list[ImagePair]:
        base = Path(root)
        pairs_file = base / "pairs.csv"
        if not pairs_file.is_file():
            raise FileNotFoundError(
                f"BLOCKED: Licensed IJB-C pairs.csv not found at {pairs_file}."
            )
        pairs: list[ImagePair] = []
        for line in pairs_file.read_text(encoding="utf-8").splitlines()[1:]:
            if not line.strip():
                continue
            left, right, label = [x.strip() for x in line.split(",")[:3]]
            pairs.append(ImagePair(base / left, base / right, int(label)))
        return pairs


class ReidSplitLoader:
    """Loads official Market-1501 / MSMT17 query & bounding_box_test splits."""

    def load(
        self, root: str | Path, dataset_name: str
    ) -> tuple[list[ReidSample], list[ReidSample]]:
        base = Path(root)
        query_dir = base / "query"
        gallery_dir = base / "bounding_box_test"
        if not query_dir.is_dir() or not gallery_dir.is_dir():
            raise FileNotFoundError(
                f"BLOCKED: {dataset_name} query/ or bounding_box_test/ not found under {base}."
            )
        return self._scan(query_dir), self._scan(gallery_dir)

    def _scan(self, folder: Path) -> list[ReidSample]:
        samples: list[ReidSample] = []
        for img in sorted(folder.glob("*.jpg")):
            parts = img.stem.split("_")
            if len(parts) < 2:
                continue
            pid = int(parts[0])
            if pid < 0:
                continue
            cam_token = parts[1].lstrip("c")
            camid = int(cam_token.split("s")[0])
            samples.append(ReidSample(img, pid, camid))
        return samples


class CampusSplitLoader:
    """Loads Phase 10 frozen campus test manifest JSON."""

    def load(self, manifest_path: str | Path) -> dict:
        p = Path(manifest_path)
        if not p.is_file():
            raise FileNotFoundError(
                f"BLOCKED: Phase 10 campus manifest not found at {p}."
            )
        return json.loads(p.read_text(encoding="utf-8"))
