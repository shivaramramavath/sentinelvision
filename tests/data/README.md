# Test Data Convention

- All test data files in `tests/data/` and `*/tests/fixtures/` MUST be real recorded data or real fixtures — never mock/fake business data or synthetic stand-ins.
- Large media files (videos, frame sequences, model weights) and sensitive/consented identity data MUST stay outside Git.
- External storage location:
  - Local development: `SENTINEL_TEST_DATA_DIR` (default `../sentinelvision-test-data` outside the repository root) or encrypted object storage bucket `sentinelvision-test-data` (access via team credentials).
- Only `tests/data/README.md` is tracked in Git; all other files under `tests/data/` are ignored via `.gitignore`.
