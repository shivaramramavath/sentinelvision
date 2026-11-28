"""Pinecone client helper for ML service."""

from pinecone import Pinecone

from src.config.settings import Settings


def create_pinecone_client(settings: Settings) -> Pinecone:
    return Pinecone(api_key=settings.pinecone_api_key.get_secret_value())


def check_pinecone(client: Pinecone, index_name: str) -> None:
    client.describe_index(index_name)
