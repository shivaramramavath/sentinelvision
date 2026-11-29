"""Re-ID dataset loaders behind IReidDataset: Market-1501, MSMT17, and CampusDataset."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol, runtime_checkable


@dataclass(frozen=True)
class ReIdSample:
    path: Path
    pid: int
    cam_id: int
    split: str


@runtime_checkable
class IReidDataset(Protocol):
    @property
    def name(self) -> str: ...

    def samples(self, split: str) -> list[ReIdSample]: ...

    def num_identities(self, split: str = "train") -> int: ...


_MARKET_RE = re.compile(r"^(-?\d+)_c(\d+)s\d+_\d+_\d+\.jpg$", re.IGNORECASE)


class Market1501Dataset:
    """Loader for Market-1501 directory layout (bounding_box_train, query, bounding_box_test)."""

    name = "market1501"

    def __init__(self, root: Path) -> None:
        self._root = root

    def samples(self, split: str) -> list[ReIdSample]:
        folder_map = {
            "train": "bounding_box_train",
            "query": "query",
            "gallery": "bounding_box_test",
            "val": "query",
        }
        folder = self._root / folder_map.get(split, split)
        if not folder.exists():
            raise FileNotFoundError(f"Market-1501 split directory missing: {folder}")

        out: list[ReIdSample] = []
        raw_pids: dict[int, int] = {}
        for img_path in sorted(folder.glob("*.jpg")):
            m = _MARKET_RE.match(img_path.name)
            if not m:
                continue
            pid = int(m.group(1))
            cam_id = int(m.group(2))
            if split == "train" and pid <= 0:
                continue
            if split == "train":
                mapped_pid = raw_pids.setdefault(pid, len(raw_pids))
            else:
                mapped_pid = pid
            out.append(ReIdSample(path=img_path, pid=mapped_pid, cam_id=cam_id, split=split))
        return out

    def num_identities(self, split: str = "train") -> int:
        return len({s.pid for s in self.samples(split) if s.pid >= 0})


class Msmt17Dataset:
    """Loader for MSMT17 list files (`list_train.txt`, `list_val.txt`, `list_query.txt`, ...)."""

    name = "msmt17"

    def __init__(self, root: Path) -> None:
        self._root = root

    def samples(self, split: str) -> list[ReIdSample]:
        list_map = {
            "train": ("train", "list_train.txt"),
            "val": ("train", "list_val.txt"),
            "query": ("test", "list_query.txt"),
            "gallery": ("test", "list_gallery.txt"),
        }
        sub_dir, list_name = list_map.get(split, (split, f"list_{split}.txt"))
        list_path = self._root / list_name
        if not list_path.exists():
            raise FileNotFoundError(f"MSMT17 split list missing: {list_path}")

        out: list[ReIdSample] = []
        for line in list_path.read_text(encoding="utf-8").splitlines():
            parts = line.strip().split()
            if len(parts) < 2:
                continue
            rel_img, pid_str = parts[0], parts[1]
            cam_match = re.search(r"_c(\d+)_", rel_img)
            cam_id = int(cam_match.group(1)) if cam_match else 1
            out.append(
                ReIdSample(
                    path=self._root / sub_dir / rel_img,
                    pid=int(pid_str),
                    cam_id=cam_id,
                    split=split,
                )
            )
        return out

    def num_identities(self, split: str = "train") -> int:
        return len({s.pid for s in self.samples(split) if s.pid >= 0})


class CampusDataset:
    """Loader for SentinelVision own-data split from a frozen JSON manifest."""

    name = "campus"

    def __init__(self, manifest_path: Path) -> None:
        self._manifest_path = manifest_path
        if not manifest_path.exists():
            raise FileNotFoundError(f"Campus manifest missing: {manifest_path}")
        self._payload = json.loads(manifest_path.read_text(encoding="utf-8"))

    def samples(self, split: str) -> list[ReIdSample]:
        entries = self._payload.get("splits", {}).get(split, [])
        base = self._manifest_path.parent
        out: list[ReIdSample] = []
        for item in entries:
            p = Path(item["path"])
            if not p.is_absolute():
                p = base / p
            out.append(
                ReIdSample(
                    path=p,
                    pid=int(item["pid"]),
                    cam_id=int(item.get("camId", 1)),
                    split=split,
                )
            )
        return out

    def num_identities(self, split: str = "train") -> int:
        return len({s.pid for s in self.samples(split) if s.pid >= 0})


def build_reid_dataset(name: str, path: Path) -> IReidDataset:
    key = name.strip().lower()
    if key == "market1501":
        return Market1501Dataset(path)
    if key == "msmt17":
        return Msmt17Dataset(path)
    if key == "campus":
        return CampusDataset(path)
    raise ValueError(f"Unknown Re-ID dataset: {name}")
