import os
import socket
import uuid
from collections.abc import Generator
from dataclasses import dataclass

import pytest


@dataclass(frozen=True)
class TestNamespace:
    run_id: str
    mongo_db: str
    redis_db: int
    redis_prefix: str
    topic_prefix: str
    pinecone_namespace: str
    cloudinary_folder: str


def _encode_resp(args: list[str]) -> bytes:
    parts = [f"*{len(args)}\r\n".encode("utf-8")]
    for arg in args:
        raw = arg.encode("utf-8")
        parts.append(f"${len(raw)}\r\n".encode("utf-8") + raw + b"\r\n")
    return b"".join(parts)


def _read_line(sock: socket.socket, buf: bytearray) -> bytes:
    while b"\r\n" not in buf:
        chunk = sock.recv(4096)
        if not chunk:
            raise ConnectionError("Unexpected EOF from Redis")
        buf.extend(chunk)
    idx = buf.index(b"\r\n")
    line = bytes(buf[:idx])
    del buf[: idx + 2]
    return line


def _read_resp(sock: socket.socket, buf: bytearray) -> object:
    line = _read_line(sock, buf)
    prefix = chr(line[0])
    payload = line[1:].decode("utf-8")
    if prefix == "+":
        return payload
    if prefix == "-":
        raise RuntimeError(f"Redis error: {payload}")
    if prefix == ":":
        return int(payload)
    if prefix == "$":
        length = int(payload)
        if length == -1:
            return None
        while len(buf) < length + 2:
            chunk = sock.recv(4096)
            if not chunk:
                raise ConnectionError("Unexpected EOF from Redis")
            buf.extend(chunk)
        data = bytes(buf[:length]).decode("utf-8")
        del buf[: length + 2]
        return data
    if prefix == "*":
        count = int(payload)
        if count == -1:
            return None
        return [_read_resp(sock, buf) for _ in range(count)]
    raise RuntimeError(f"Unsupported RESP prefix: {prefix}")


def run_redis_commands(commands: list[list[str]]) -> list[object]:
    host = os.environ.get("REDIS_HOST", "127.0.0.1")
    port = int(os.environ.get("REDIS_PORT", "6379"))
    with socket.create_connection((host, port), timeout=5) as sock:
        for cmd in commands:
            sock.sendall(_encode_resp(cmd))
        buf = bytearray()
        return [_read_resp(sock, buf) for _ in commands]


def create_test_namespace() -> TestNamespace:
    run_id = uuid.uuid4().hex[:12]
    return TestNamespace(
        run_id=run_id,
        mongo_db=f"sentinel_test_{run_id}",
        redis_db=15,
        redis_prefix=f"t:{run_id}:",
        topic_prefix=f"test.{run_id}.",
        pinecone_namespace="test",
        cloudinary_folder="sentinel/test",
    )


def cleanup_test_namespace(ns: TestNamespace) -> None:
    cursor = "0"
    while True:
        _, scan_res = run_redis_commands(
            [
                ["SELECT", str(ns.redis_db)],
                ["SCAN", cursor, "MATCH", f"{ns.redis_prefix}*", "COUNT", "100"],
            ]
        )
        assert isinstance(scan_res, list)
        cursor = str(scan_res[0])
        keys = [str(k) for k in scan_res[1]]
        if keys:
            run_redis_commands([["SELECT", str(ns.redis_db)], ["DEL", *keys]])
        if cursor == "0":
            break


@pytest.fixture
def test_namespace() -> Generator[TestNamespace, None, None]:
    ns = create_test_namespace()
    try:
        yield ns
    finally:
        cleanup_test_namespace(ns)
