# CNTE-VSL institutional integration — Phase 2H.2 foundation

**Status:** Provider-neutral policy and adapter seam implemented; pilot remains the only running mode. This document is not an authentication approval or a production release.

## Identity and authorization contract

The authoritative CNTE identity owner must confirm the provider, issuer, stable subject identifier, tenant identifier, credential verification flow and trusted enrollment/grant interface before connecting a real adapter. The current classroom display names, room codes and pilot credentials must never establish an official identity. The server-side resolver accepts identity verification and grant loading as separate trusted dependencies; any failure yields no principal. It does not implement credential verification itself.

| Role | Allowed scope |
|---|---|
| Student | Join an enrolled course; own attempt action, submission and result read |
| Lecturer | Assigned course classroom management, attempt review and course records |
| Department head | Assigned department records and quality indicators |
| Quality assurance officer | Institution-scoped aggregate quality indicators |
| Administrator | Institution-scoped configuration, access administration and audit; no implicit grade review |

Roles are additive only when separately authorized; every resource operation requires matching tenant and the relevant course, department or ownership scope. Resource scope comes from the trusted record repository, not an input form. A verified principal is short-lived and immutable within the server process; renewal and revocation must be implemented when the real provider is connected.

## Activation hold

- Default VSL_ACCESS_MODE=pilot retains existing development classroom behavior.
- VSL_ACCESS_MODE=institutional refuses to start until real identity and enrollment integration is completed and reviewed.
- Unknown mode also refuses startup. Health metadata identifies the pilot and explicitly reports institutional identity and official records as false.
- No provider credentials, tenant configuration, real users or live services have been accessed or changed.

## Required provider decisions

1. Confirm whether CNTE's current authenticated application or an institutional identity provider is the authoritative identity service.
2. Confirm the tenant, stable user identifier and verified role/grant sources; define course registration and lecturer assignment contracts.
3. Provision a staging-only integration registration and synthetic fixtures through the institution's approved process. Never place secrets in the repository or chat.
4. Define sign-in, sign-out, session expiry/revocation, enrollment withdrawal, course changes, audit and record-retention policy. Add server and browser integration tests before enabling institutional mode.
5. Bind classroom, assessment and portfolio records to the verified subject and tenant; migrate pilot evidence only under explicit academic policy (do not silently promote it).
6. Establish durable record storage, backups, recovery, institutional access review and controlled rollout. Official records remain disabled until these gates pass.

## Acceptance evidence

Synthetic unit tests exercise the resolver contract, scoped permissions, expiry and activation hold. Existing pilot integration tests verify unchanged classroom behavior and pilot health metadata. Actual provider verification, institutional enrollment, production deployment and real data migration are not covered by this milestone.

## Phase 2H.3 — CNTE registration alignment

CNTE is the sole authority for course registration and enrollment. The VSL integration may read approved course references only; it must not issue registration codes, change payment clearance, enroll students, approve registrations, recreate a curriculum, or write grades. Course scope consists of the authoritative course code, academic year and term; normalization of course codes is for matching only. A VSL scope key is a reference, not a new enrollment identifier.

The adapter rechecks current approved student course references for each access decision and requires an independent authorized teaching decision that exactly matches the verified lecturer, tenant, course, academic year and term. Failed or ambiguous reads deny access. Resource ownership and term scope must be resolved on the server. No identity, registration or teaching assertion provided by a browser is accepted as authoritative.

Before connecting the real provider, the CNTE integration owner must confirm a read-only term-scoped authorization contract that preserves repeat-course and historical-term distinctions and resolves current teaching authority. A course hub or roster that combines terms is not sufficient for all formal examination eligibility decisions. Historical approved record access after enrollment changes requires a separate Registrar policy. Existing institutional startup hold remains in effect.

The implementation is an adapter foundation tested with synthetic records only. No CNTE registration data, production source code or credentials are stored in VSL. No new registration UI or database collection has been added.

### Term-specific approved-course interface alignment

The student adapter now requires the authoritative response to echo the verified CNTE subject, academic year and term, and every course reference must belong to that scope. The registration read is requested for the selected year and term. Mismatched responses and mixed-term references deny access. Institutional activation remains unavailable pending verified identity binding and an approved term-specific teaching authority.

### Trimester-specific teaching eligibility

The institution has confirmed T1 = Trimester 1, T2 = Trimester 2 and T3 = Trimester 3. The CNTE-side read-only teaching decision now checks an authenticated faculty member's active assignment for the exact course, year and trimester. Legacy Semester labels do not authorize access and must be reconciled by the Registrar.

The VSL connector binding validates the endpoint's minimal subject, course and term response, and binds it to the institution tenant configured by the trusted server-side connector. Neither browser tenant assertions nor legacy term labels can grant access. Live credential verification and deployment remain pending; pilot access is unchanged.

## Phase 2H.4 — Permanent competency evidence foundation

CNTE is the official academic record authority. Approved VSL evidence must be linked to an existing CNTE assessment and submission with an explicitly verified course, academic year, trimester, laboratory and learner subject. Pilot records are not eligible. The server-internal evidence builder validates the approved attempt and scoped verified reviewer, separates model and faculty outcomes, and produces a minimal summary with a deterministic source digest.

The CNTE-side foundation attaches the summary to the existing submission, with idempotent bounded storage and no grade, enrollment or transcript mutation. The source digest is not a signature; trusted source transport, durable detailed evidence retention, immutable binding, real database testing and Registrar policy remain activation requirements.

## Phase 2H.5 — Official grade integration preview

CNTE's existing course assessment point totals, category weights, grade conversions and Registrar transcript rules remain authoritative. The CNTE-side internal preview requires stored approved evidence, a graded existing submission, exact course/year/trimester binding and an explicitly approved choice of faculty or model score. It reports candidate assessment points without changing grades or GPA.

Official posting remains disabled. Confirm the score basis and ensure the CNTE course gradebook and participation data are explicitly trimester-isolated before any posting, including repeat-course handling. No separate grade ledger or conversion has been introduced.

### Faculty-approved grade policy and trimester isolation

The approved academic contribution is the faculty-reviewed practical score only. Model scores remain supporting simulation evidence; there is no automatic fallback. The CNTE-side candidate preview uses existing assessment points and the term-isolated running preview invokes CNTE's existing grade calculator and weights, rejecting missing or conflicting term scope. Official posting is still disabled until complete authoritative term records and the existing academic approval workflow are verified.
