# Universal Practical Examination Engine — Phase 1.9A

This is a server-only domain foundation, not a deployed examination service.

## Modes

| Mode | Guidance | Timing |
| --- | --- | --- |
| Guided | Full; corrective feedback | Untimed |
| Independent | Optional; corrective feedback | Untimed |
| Examination | Restricted; corrective feedback suppressed | Server deadline |

The engine exposes register, start, perform, submit, inspect, tick and review.
Each registration contains a discipline identifier, validated assignment catalogue,
mode, and optional faculty rubric. Timed examinations require duration and attempt
limit. Assignment selection uses the server random generator, and an injected
clock and selector support deterministic tests.

The initial adapters reuse the existing quantitative chemistry and water models.
Their original validated assessment scores are preserved. Optional faculty rubric
scores are calculated and stored separately. Additional laboratories can implement
the adapter interface: validate(assignment), create(assignment), action(state,
action, at), assess(state), optional finish(state, at).

Submission locks the attempt and records the model assessment, reason, time and
ordered audit trail. Faculty review records reviewer, decision, comment and
optional weighted criteria separately. No grades are written to CNTE.

## Hosting requirements (next increment)

- Resolve students, lecturers, institution and accommodations through trusted
  authentication and authorization before calling the engine.
- Store configs, attempts and audit records durably with institutional isolation.
  The current implementation is in-memory; restarts lose its state.
- Invoke tick on a server scheduler and coordinate concurrent requests.
- Project formal examination state without assistance, corrective messages,
  rubric answers or raw event logs. Engine results are trusted server data,
  not safe student-facing responses.
- Connect continuous simulations to the server flow clock before supporting
  them in a formal live exam. The domain adapter stops water flow on finalization.
- Build the student and faculty interfaces, practical timer, submission controls,
  exam report and review workflow. Validate via local HTTP and browser scenarios.

## Verification

Run npm test for the domain and regression suites, npm run test:integration
for existing live classrooms, and npm run test:browser on a Chrome-equipped
machine (set CHROME_PATH if needed).

## Phase 1.9B — Local live examination pilot

The server now exposes classroom-scoped exam configuration, start, action,
submit, accommodation and review operations for quantitative chemistry.
The local classroom session determines the role and student identity. Student
responses omit raw action logs and formal assessment results until review.
The server polls exam deadlines every 250 ms, and the browser displays a
countdown anchored to server time. A lecturer cannot close a classroom with
active attempts; a timed attempt must fit within the classroom lifetime.

Create/join a quantitative chemistry classroom on the local development server,
then follow the Practical examination pilot link from the chemistry workbench.
The separate accessible controls support the existing chemistry model; no 3D
exam integration or external proctoring is implied. The standard assignment is
fixed in this pilot. The browser flow is tested only on a localhost server with
no preview key; network hosting requires the existing authenticated gateway.

The engine still uses in-memory data. Do not use real learners or institutional
grades. Durable institutional records, recovery after server restart, identity
integration, immersive exam controls and secure examination supervision remain
release gates. Classroom expiry or server restart makes pilot records unavailable.

Run npm run test:exam-integration (approximately one minute for actual expiry)
and npm run test:browser (both classroom and examination acceptance).
