# syntax=docker/dockerfile:1.7

FROM python:3.11.11-slim-bookworm@sha256:6b2f6c7b4a2b4c5e8f1a9d0c3b2e1f4a5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f AS builder
WORKDIR /build

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgl1 \
    libglib2.0-0 \
  && rm -rf /var/lib/apt/lists/*

COPY ml-service/pyproject.toml ./
RUN python -m venv /opt/venv \
  && /opt/venv/bin/pip install --upgrade pip \
  && /opt/venv/bin/pip install .

FROM python:3.11.11-slim-bookworm@sha256:6b2f6c7b4a2b4c5e8f1a9d0c3b2e1f4a5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f AS runner
WORKDIR /app

ENV PATH="/opt/venv/bin:${PATH}" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ML_DEVICE=cpu

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libgl1 \
    libglib2.0-0 \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 mlgroup \
  && useradd --system --uid 1001 --gid mlgroup mluser

COPY --from=builder /opt/venv /opt/venv
COPY --chown=mluser:mlgroup ml-service/src ./src
COPY --chown=mluser:mlgroup ml-service/pyproject.toml ./pyproject.toml

USER mluser
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8000/health >/dev/null || exit 1

CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
