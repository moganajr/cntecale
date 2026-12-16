# R3C.6 isolated institutional readiness candidate

Run from cnte-vsl with Node (existing fixture test) and Python 3.10+:
```sh
fixture=$(mktemp -d)
VSL_EVIDENCE_TEST_ROOT="$fixture" node tests/synthetic-evidence-store.test.mjs
python3 institutional/acceptance.py "$fixture"
```
Keep fixture and keys private; never commit these. Acceptance creates and removes a separate temporary SQLite registry. No HTTP listener, DNS, CALE credentials, official records, or network connection is needed.

The operator-only registry holds courses, departments, term cohorts, enrollments, server-managed scoped grants and approved evidence projections. The authenticated R3C.5 importer checks room mapping and HMAC/audit chain; exact repeat is idempotent, conflicting source data fails rather than rewriting approved evidence. Scores are not official grades. Load fixtures are excluded from the CALE preview. The preview is a local versioned read-only synthetic payload, not a connected CALE integration. No external API or write route exists.

This is a single-host SQLite/WAL reference implementation, not an institutional production deployment. Caller identity is trusted by the library; wire only behind the verified R3C.4 gateway in a subsequent milestone. Read access events are transactional for successful operations; denied requests are not audited by this reference library. No operator UI, term transfer, grade equivalence, correction/revocation reconciliation, or official writeback; new snapshots do not remove absent historical evidence. Audit chain signs events, and a separately keyed checkpoint covers all table contents; the checkpoint must be stored independently to detect privileged rollback. No external anchor or scheduled/offsite backups yet. Future PostgreSQL migration, real identity and load/HA acceptance, and authenticated narrowly scoped read-only CALE contract require separate implementation and approval.
