from tests.conftest import (
    TestNamespace,
    cleanup_test_namespace,
    create_test_namespace,
    run_redis_commands,
)


def test_namespace_isolation(test_namespace: TestNamespace) -> None:
    other = create_test_namespace()
    try:
        assert test_namespace.run_id != other.run_id
        assert test_namespace.mongo_db == f"sentinel_test_{test_namespace.run_id}"
        assert test_namespace.topic_prefix == f"test.{test_namespace.run_id}."

        run_redis_commands(
            [
                ["SELECT", str(test_namespace.redis_db)],
                ["SET", f"{test_namespace.redis_prefix}item", "one"],
                ["SET", f"{other.redis_prefix}item", "two"],
            ]
        )

        _, val_other = run_redis_commands(
            [
                ["SELECT", str(other.redis_db)],
                ["GET", f"{other.redis_prefix}item"],
            ]
        )
        assert val_other == "two"

        cleanup_test_namespace(other)

        _, val_primary_after, val_other_after = run_redis_commands(
            [
                ["SELECT", str(test_namespace.redis_db)],
                ["GET", f"{test_namespace.redis_prefix}item"],
                ["GET", f"{other.redis_prefix}item"],
            ]
        )
        assert val_primary_after == "one"
        assert val_other_after is None
    finally:
        cleanup_test_namespace(other)
