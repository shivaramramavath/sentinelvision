"""Pose binning utilities for face yaw/pitch and body keypoint orientation."""

from __future__ import annotations


class PoseBinner:
    """Maps continuous face angles or body keypoints into discrete pose bins."""

    def bin_face(self, yaw: float, pitch: float = 0.0) -> str:
        abs_yaw = abs(yaw)
        if abs_yaw < 15.0:
            return "frontal"
        if -45.0 <= yaw <= -15.0:
            return "left"
        if 15.0 <= yaw <= 45.0:
            return "right"
        return "profile"

    def bin_body(
        self,
        present_regions: list[str] | None = None,
        keypoints: list[tuple[float, float, float]] | None = None,
    ) -> str:
        if keypoints and len(keypoints) >= 13:
            # COCO keypoints: 5=left_shoulder, 6=right_shoulder, 0=nose
            lx, _, lc = keypoints[5]
            rx, _, rc = keypoints[6]
            _, _, nc = keypoints[0]
            if lc >= 0.3 and rc >= 0.3:
                span = abs(lx - rx)
                if span < 15.0:
                    return "side"
                return "front" if nc >= 0.3 else "back"
        if present_regions and "head" not in present_regions:
            return "back"
        return "front"
