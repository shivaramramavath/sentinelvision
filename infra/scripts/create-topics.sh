#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1

BOOTSTRAP_SERVER="${KAFKA_BOOTSTRAP_SERVER:-localhost:9092}"
KAFKA_TOPICS_BIN="${KAFKA_TOPICS_BIN:-/opt/kafka/bin/kafka-topics.sh}"

run_kafka_topics() {
  if [ -x "$KAFKA_TOPICS_BIN" ]; then
    "$KAFKA_TOPICS_BIN" --bootstrap-server "$BOOTSTRAP_SERVER" "$@"
  else
    docker compose -f infra/docker-compose.yml exec -T kafka \
      "$KAFKA_TOPICS_BIN" --bootstrap-server "$BOOTSTRAP_SERVER" "$@"
  fi
}

create_topic() {
  local name="$1"
  local partitions="$2"
  local retention_ms="$3"

  run_kafka_topics \
    --create \
    --if-not-exists \
    --topic "$name" \
    --partitions "$partitions" \
    --replication-factor 1 \
    --config "retention.ms=$retention_ms"
}

TEN_MIN_MS=600000
SEVEN_DAYS_MS=604800000
THIRTY_DAYS_MS=2592000000

create_topic "frames.raw" 6 "$TEN_MIN_MS"
create_topic "detections.person" 6 "$SEVEN_DAYS_MS"
create_topic "tracks.updated" 6 "$SEVEN_DAYS_MS"
create_topic "matches.candidate" 3 "$SEVEN_DAYS_MS"
create_topic "candidates.emitted" 3 "$SEVEN_DAYS_MS"
create_topic "camera.events" 3 "$SEVEN_DAYS_MS"
create_topic "audit.events" 1 "$SEVEN_DAYS_MS"

create_topic "frames.raw.dlq" 1 "$THIRTY_DAYS_MS"
create_topic "tracks.updated.dlq" 1 "$THIRTY_DAYS_MS"
create_topic "matches.candidate.dlq" 1 "$THIRTY_DAYS_MS"

echo "Kafka topics provisioned:"
run_kafka_topics --list | sort
