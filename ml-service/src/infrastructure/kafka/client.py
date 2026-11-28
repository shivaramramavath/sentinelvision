"""Kafka metadata probe for ML service."""

from kafka import KafkaAdminClient


def check_kafka(brokers: str) -> None:
    admin = KafkaAdminClient(
        bootstrap_servers=[b.strip() for b in brokers.split(",") if b.strip()],
        request_timeout_ms=2000,
    )
    try:
        admin.list_topics()
    finally:
        admin.close()
