# Migrations

Status: not started. Created in phase 03b.

Every collection, index and TTL rule is created by a timestamped migration with up and down. autoIndex is off. A drift check compares schema indexes with the database. migrate:up takes a Redis lock.
