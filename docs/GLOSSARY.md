# Glossary

| Term | Meaning |
|---|---|
| Re-ID | Matching a person across cameras by body appearance |
| ArcFace / OSNet / SCRFD / YOLO / ByteTrack | Face embedder / body embedder / face detector / person detector / tracker |
| Track | Sequence of detections of one person on one camera |
| Candidate | A scored possible match that passed corroboration |
| Sighting | A stored, merged observation of the person on one camera (UTC time, location snapshot, images) |
| Dwell merge | Combining candidates on one camera within a window into one sighting |
| Unverified / ML-verified / Confirmed / Rejected | Sighting states: needs a human / accepted automatically / confirmed by a human / removed |
| Evidence | ML output used by the verification policy (margin, trail similarity, conflicts) |
| Verification policy | NestJS rules that auto-accept, ask a human or discard |
| Readiness gate | Checks that must pass before auto-verification runs |
| Spot check | Random human check of an auto-verified sighting |
| Draft case | Case without an accepted reference photo; not searchable |
| Trail vectors | Per-case vectors of stored sightings used to compare with the previous sighting |
| Clothing window | Time within which body similarity to the previous sighting is trusted |
| Hard negative | Rejected look-alike stored per case to suppress repeats |
| Promotion | Human-confirmed crop added to the case references |
| Gold label | Human-confirmed, human-rejected or spot-check label usable for training |
| Shadow mode | A candidate model runs beside the active one without emitting |
| Gates | Evaluation checks a new model must pass before activation |
| Model registry | Versioned, hash-verified artifacts with audited activation and rollback |
| Outbox | Table written in the same transaction as the data; a relay publishes it |
| Unit of work | A transaction wrapper shared by repositories |
| Use case | One class per application action |
| Module kit | Layers and base-class implementations every backend module has |
| Cache-aside | Read cache, load and store on a miss |
| Write-behind | Write to Redis first, flush to the database by a job |
| Hash-chained ledger | Audit log where each entry includes the previous hash |
| Four-eyes | Second approver required |
| Topology, plausibility, clock offset | Camera travel times, impossible-jump scoring, per-camera time correction |
| Segment | One part of a route split by a long gap or a date change |
| DLQ | Dead-letter queue or topic |
| PSI, KS | Drift statistics |
| ECE, FMR, Rank-1, mAP, IDF1, MOTA | Calibration error, false match rate, retrieval and tracking metrics |
| BLOCKED | Work waiting for data, a model or a credential; never faked |
