# R3C.3 — isolated synthetic identity acceptance

This is a local, read-only identity acceptance candidate. It is separate from `live-server/server.js`, does not start with the VSL app, and never reads the production or staging examination store. No DNS, container deployment, real CNTE account, official score, or institutional access mode changes are included.

Run `node tests/synthetic-pilot-access.test.mjs` within cnte-vsl. It generates temporary Ed25519 key pairs in memory, tests signed test-only identities on an ephemeral loopback HTTP server, then closes it. No credential or key file is committed.

Synthetic subjects and scope are server-controlled: two students, two lecturers, department head, QA and administrator. Identity verification requires fixed issuer, tenant, audience, registered subject, issued-at and expiry (maximum five minutes); role claims and wrong signatures are refused. Approved-only synthetic student/course evidence and departmental/institutional aggregates are read-only. QA cannot retrieve individual evidence; administrator can see capability metadata but cannot change grants. No query-based scope overrides or write endpoints are exposed.

A future manual test may start the standalone server using an explicitly generated **test-only** Ed25519 public key file via VSL_SYNTHETIC_PUBLIC_KEY_FILE and VSL_SYNTHETIC_PILOT=R3C3_LOCAL_ONLY. Default port 18081, binds IPv4 loopback only, and rejects non-loopback clients. Do not expose it using reverse proxies; authenticated reviewer device access needs separate design and approval. Token replay remains possible within the short test validity window; this is not production OIDC or CNTE SSO. The synthetic fixture is intentionally static, and not a substitute for actual institutional enrollment, live-lab role assignment, or examination evidence. Institutional mode remains disabled in the existing application; actual integration needs trusted issuer verification, approved enrollment lookups, access revocation, audit and browser/device tests.

Deployment, real reviewer identity enrollment, backup automation and CALE integration remain gated.
