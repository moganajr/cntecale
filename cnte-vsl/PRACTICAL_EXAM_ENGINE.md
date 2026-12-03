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
