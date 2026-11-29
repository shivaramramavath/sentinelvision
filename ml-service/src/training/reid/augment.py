"""Re-ID augmentation pipeline extending BasePreprocessor."""

from __future__ import annotations

import cv2
import numpy as np
import torch

from src.core.base_preprocessor import BasePreprocessor

_IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
_IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


class ReidAugmenter(BasePreprocessor):
    """Random crop, flip, colour jitter, Gaussian blur, and random erasing for 256x128 Re-ID."""

    def __init__(
        self,
        *,
        height: int = 256,
        width: int = 128,
        train: bool = True,
        seed: int = 42,
        erase_prob: float = 0.5,
    ) -> None:
        self._height = height
        self._width = width
        self._train = train
        self._rng = np.random.default_rng(seed)
        self._erase_prob = erase_prob

    def preprocess(self, sample: np.ndarray) -> torch.Tensor:
        img = sample
        if img.ndim == 2:
            img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)

        if self._train:
            # Random resized crop (zoom 85%..100%).
            h, w = img.shape[:2]
            scale = float(self._rng.uniform(0.85, 1.0))
            ch, cw = max(2, int(h * scale)), max(2, int(w * scale))
            y0 = int(self._rng.integers(0, max(1, h - ch + 1)))
            x0 = int(self._rng.integers(0, max(1, w - cw + 1)))
            img = img[y0 : y0 + ch, x0 : x0 + cw]

        resized = cv2.resize(img, (self._width, self._height), interpolation=cv2.INTER_LINEAR)

        if self._train:
            # Horizontal flip (p = 0.5).
            if self._rng.random() < 0.5:
                resized = np.ascontiguousarray(resized[:, ::-1, :])

            # Colour jitter (brightness/contrast).
            alpha = float(self._rng.uniform(0.85, 1.15))
            beta = float(self._rng.uniform(-12.0, 12.0))
            resized = np.clip(resized.astype(np.float32) * alpha + beta, 0, 255).astype(np.uint8)

            # Gaussian blur (p = 0.2).
            if self._rng.random() < 0.2:
                resized = cv2.GaussianBlur(resized, (3, 3), sigmaX=0.8)

            # Random erasing (p = erase_prob).
            if self._rng.random() < self._erase_prob:
                eh = int(self._rng.integers(16, max(17, self._height // 3)))
                ew = int(self._rng.integers(12, max(13, self._width // 2)))
                ey = int(self._rng.integers(0, max(1, self._height - eh + 1)))
                ex = int(self._rng.integers(0, max(1, self._width - ew + 1)))
                resized[ey : ey + eh, ex : ex + ew] = 127

        rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        norm = (rgb - _IMAGENET_MEAN) / _IMAGENET_STD
        chw = np.transpose(norm, (2, 0, 1)).astype(np.float32)
        return torch.from_numpy(chw)
