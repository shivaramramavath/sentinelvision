"""In-process lazy model registry. Pattern: Registry / Lazy Initialization."""

from collections.abc import Callable
from dataclasses import dataclass

from pydantic import BaseModel

from src.core.exceptions.errors import MLServiceError
from src.models.base.base_model import BaseMLModel


class ModelInfo(BaseModel):
    name: str
    version: str
    device: str
    loaded: bool


@dataclass
class _ModelEntry:
    name: str
    version: str
    device: str
    loader: Callable[[], BaseMLModel]
    instance: BaseMLModel | None = None


class ModelRegistry:
    """Stores lazy model loaders and exposes metadata without forcing eager load."""

    def __init__(self) -> None:
        self._entries: dict[str, _ModelEntry] = {}

    def register(
        self,
        name: str,
        version: str,
        device: str,
        loader: Callable[[], BaseMLModel],
    ) -> None:
        self._entries[name] = _ModelEntry(
            name=name,
            version=version,
            device=device,
            loader=loader,
        )

    def get(self, name: str) -> BaseMLModel:
        entry = self._entries.get(name)
        if entry is None:
            raise MLServiceError("MODEL_NOT_FOUND", f"Model '{name}' is not registered", 404)
        if entry.instance is None:
            instance = entry.loader()
            instance.load()
            entry.instance = instance
        return entry.instance

    def info(self) -> list[ModelInfo]:
        return [
            ModelInfo(
                name=entry.name,
                version=entry.version,
                device=entry.device,
                loaded=entry.instance is not None,
            )
            for entry in self._entries.values()
        ]
