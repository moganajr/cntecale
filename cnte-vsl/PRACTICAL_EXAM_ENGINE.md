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

## Phase 1.9C — Persistent pilot records and recovery

Set VSL_EXAM_STORE to an absolute JSON file path in an existing, restricted
folder outside the served project, preferably on a durable mounted volume.
If not configured, the service retains the original temporary mode. Do not
share the file or use it with multiple server processes. Use operating-system
access controls, encrypted storage and tested backups for institutional data.

The single-writer store atomically replaces a flushed snapshot after successful
mutations; it includes configuration, accommodations, participant roster,
model state, original deadlines, reviews and audit history. Classroom bearer
credentials are represented by SHA-256 digests, not raw tokens. Storage failure
blocks further exam operations until the service is restarted and storage is
resolved; the last successful checkpoint remains authoritative.

The exam endpoint can recover after a server restart independently of the
ordinary collaborative classroom. Existing browser session credentials can
continue an active attempt and access approved records. New live classroom
joins are not restored. Deadlines do not restart, and a recovered overdue
attempt is submitted by the server clock. Approved records remain available
through the examination endpoint after classroom expiry while the stored
credential and archive are retained. The lecturer and student can export only
faculty-approved results, with student reports scoped to their own records.

This is a development pilot, not an official transcript system. The data file
is not a multi-writer database, and institutional SSO, retention/erasure policy,
backup/restore drills, production-grade access control and signed transcript
integration remain required. Keep real institutional records out of this pilot.

Run npm run test:exam-recovery to exercise two actual server restarts with an
isolated synthetic store. The other integration and browser tests explicitly
use in-memory mode to avoid touching a configured persistent store.

## Phase 1.9D — Immersive chemistry examination

Students open the immersive practical from the examination dashboard. The
existing general chemistry workbench is reused in exam mode. Its apparatus
clicks, drag routing, solvent delivery, accessible station controls and visual
state updates use the server examination attempt. The existing practice and
live classroom paths remain separate. No local practice scoring, reset or
unapproved report is available in exam mode. A disconnected or expired attempt
cannot send further actions until the server confirms an active session.

Guided mode displays the demonstrator and contextual instructions; independent
mode provides an optional guidance toggle; formal mode suppresses the guide,
demonstrator, solution background, corrective drop hints and local assessment.
The timer is anchored to server time and submission is explicit or automatic
on the server deadline. Reloading restores the current attempt, not a new one.
The dashboard continues to handle faculty review and approved record exports.

The browser acceptance scenario uses actual canvas click and drag interactions,
then completes the virtual preparation through accessible controls and verifies
server assessment. It checks all three modes. This is a quantitative chemistry
pilot, not an external proctoring or lockdown system. Scientific animation
accuracy, accessibility specialist review, institutional identity and deployment
approval remain release gates.

## Phase 2A — Chemistry spatial navigation pilot

The existing chemistry room now supports fixed overview, balance and flask
views plus independent first-person and third-person navigation. WASD and
arrow keys, or press-and-hold touch controls, move the learner within the
room's collision-aware aisle; the student avatar is visible in third person.
Camera movement and avatar animation are visual and never change the server
practical state, score, attempt or deadline.

A representative equipment storage rack adds selectable reference mass,
weighing vessel and reagent props. Existing drag-and-drop routes remain
scientifically validated and continue to send server actions in examination
mode. The transported preview is neutral in restricted mode, with no
correct/incorrect color hints. This is a visual storage/transport increment,
not a separate apparatus inventory or physics engine.

The flask liquid mesh follows an illustrative volume-to-height profile,
including a small concave meniscus. The 100 mL teaching calibration aligns
with the existing mark, and the eye-level view aligns the camera with the
visual center of the meniscus. This does not change the numerical solution
model or automatically confirm a student observation. Physical validation
and measurement-uncertainty simulation remain future work.

The immersive browser scenario verifies keyboard collision behavior, view
switching, the eye-level view, storage collection and full examination scoring.

## Phase 2B — Apparatus presentation and measurement analysis

The chemistry pilot adds a digital 3D balance face, bounded fine mass-input
adjustments, articulated learner hand contact during apparatus drag, and
non-interactive visual props for stirring, transfer and mixing. Animations
start only from observed changes in the existing accepted scientific state;
no animation authorizes an action or alters a grade. Optional synthesized
operation sounds are local, off by default, and do not record audio.

The uncertainty analysis uses assumed independent standard uncertainties
(0.002 g mass and 0.5 mL volume) and first-order propagation into calculated
concentration. It is illustrative and does not inject random error or alter
the existing competency rubric. It is visible in guided practice and after
formal faculty approval, but not during an active formal examination.

Heating is deliberately not added to the standard-solution procedure because
the validated chemistry model does not require or assess heating. A separate
validated thermal experiment and physically accurate fluid/thermal simulation
remain future work. Visual effects are not metrology or fluid dynamics.

## Phase 2C.1 — Density measurement practical

Density is a separate registered laboratory adapter under the existing
quantitative chemistry classroom, accessible from the catalogue or the
standard-solution room. Lecturers select the density activity when configuring
an examination. The server selects one of three benign synthetic sample variants.
Existing standard-solution assignments and assessment remain unchanged.

The workbench includes PPE, reference mass, tare, virtual sample collection,
net mass, graduated-cylinder eye-level observation, learner-entered density
calculation, record export, and reused first/third-person views with articulated
avatars. Local guided and independent practice are available. The exam service
uses the existing deadlines, attempt limits, review and opt-in durable records.
Formal views omit guidance, model score and uncertainty analysis until review.

Density is calculated from measured net mass divided by observed volume; the
calculation criterion uses the learner's accepted observation rather than a
hidden true value. The uncertainty display uses assumed independent standard
uncertainties of 0.002 g and 0.5 mL. Samples, instruments and visual scale are
educational simulations, not certified measurements. The pilot is not a
proctoring or locked examination environment.

The automated tests cover all three sample variants, a calculation error,
formal adapter selection, browser apparatus click/drag, eye-level view, faculty
approval and approved export; recovery also restores the new density attempt.

## Phase 2C.2 — Standard solution dilution practical

The dilution adapter adds three benign virtual sodium chloride assignments.
Students calculate the planned aliquot, select and prepare a virtual pipette,
measure and transfer the aliquot, incrementally deliver virtual solvent,
verify the final meniscus, mix and record the concentration. The model uses
ideal conservation of solute and assumes complete transfer. The assessment
separately checks planning, actual aliquot, final volume and calculation.

The dedicated workbench reuses the immersive navigation, avatar, neutral
formal drag preview and geometry-based flask visual. Pipette drag-to-flask
interactions and accessible controls invoke the same server actions. The
uncertainty analysis uses illustrative independent pipette and flask standard
uncertainties (0.1 mL and 0.5 mL); stock uncertainty is not represented.
Guided or reviewed work may see the analysis; active formal exams do not.

The existing classroom examination configuration now offers dilution as an
activity. It reuses durable attempts, deadlines, faculty review and approved
exports. Model tests cover all three assignments, incorrect aliquot and
volume gates; browser tests cover actual drag transfer, incremental delivery,
review and the 100/100 server result. Recovery includes the dilution adapter.
This is a simulation pilot, not certified laboratory metrology or proctoring.

## Phase 2C.3 — Repeated-trial titration

This adapter extends the existing virtual titration state machine with optional
assignment inputs while preserving the original default scenario and grading.
Three synthetic virtual cases use the existing idealized pH and endpoint
functions. The repeated-trial workbench reuses the apparatus collection and
preparation actions, supports discrete server-authoritative delivery, a clickable
3D stopcock, a burette eye-level view and an observed pH-versus-volume curve.

The original metrology helpers calculate titres and check concordance (two
accepted measurements, spread at most 0.20 mL). The existing practical rubric
is reused; the interpretation criterion additionally requires a correct
calculated concentration, and passing requires the calculation to be correct.
The uncertainty analysis is illustrative and assumes independent reading and
sample-volume uncertainties; it excludes systematic and reference-solution
uncertainty. The model is not a calibrated laboratory method.

The repeated-trial activity is selectable in the existing examination dashboard.
Formal student responses omit the hidden case concentration and trial acceptance
flags until review, but expose simulated physical readings and measured curve
points. The classic single-trial laboratory remains available. Recovery and
approved exports use the existing persistence service. This is not proctoring.

## Phase 2C.4 — Water calorimetry

Three bounded virtual water assignments support measuring mass and initial/final
temperature, recording four simulated energy increments and deriving specific
heat from the observed energy balance. The ideal model assumes negligible
container heat capacity, no losses and complete transfer of the fixed virtual
energy; it is not a heater design or a real thermal procedure. The temperature
trace represents virtual experimental time, not physical heating kinetics.

The dedicated workbench reuses the shared navigation, avatars and examination
client. A virtual thermometer can be dragged into the calorimeter, and the
3D energy-step control sends the same bounded action as accessible controls.
The observed temperature-versus-time curve is drawn from the server's recorded
points. The uncertainty analysis propagates assumed independent energy (10 J),
mass (0.1 g) and temperature-reading (0.1 °C each) standard uncertainties. It
is illustrative and is suppressed during formal examinations until review.

The activity is available in the catalogue and examination configuration.
Automated tests cover all assignments, bounded input, energy conservation,
calculation errors and uncertainty; browser tests demonstrate actual virtual
thermometer placement, energy input, recorded trace, faculty approval and a
100/100 server assessment. Recovery includes the thermal adapter.

### Shared chemistry workbench accessibility (Phase 2D.1)

All five chemistry practical pages and the examination dashboard share compact
mobile spacing, responsive station layouts, visible keyboard focus, a keyboard
skip link targeting the main controls, and minimum 44 CSS pixel mobile button
heights. Native inputs and explicit apparatus buttons remain available alongside
the 3D view. Hidden assessment content stays hidden; CSS transitions respect
the reduced-motion preference. Browser regression tests use a touch-enabled
360 CSS pixel viewport and check page width, visible button height, hidden
content and keyboard activation of the skip link on all six pages. These checks
are a baseline, not a full accessibility certification or physical device test.

### Shared immersive-room accessibility (Phase 2D.2)

The clean-water, titration, physics, plant microscopy, mechanical, irrigation
and applied-skills rooms share responsive stage layouts. On narrow viewports,
status indicators, the 3D canvas, guidance and camera controls occupy
separate regions; the microscopy viewer also moves into the document flow.
Visible mobile buttons meet the 44 CSS pixel height baseline and all seven
rooms include keyboard skip links. The browser suite verifies non-overlapping
stage and controls, horizontal fit, hidden states and keyboard navigation at
320 and 360 CSS pixels. Scientific models and assessment rules are unchanged.

### Display-only rendering policy (Phase 2D.3)

All twelve immersive rooms share a rendering policy. Narrow viewports (850 CSS
pixels or less), reported memory of 4 GB or less, or four or fewer reported
logical processors use a balanced profile: device pixel ratio is capped at 1
and continuous drawing is paced at approximately 30 FPS. Standard profiles
keep their existing 1.5 or 1.6 pixel-ratio caps and native frame cadence.
Continuous draws stop when the document is hidden or the stage is offscreen;
interactive state updates remain available. Scientific state, fluid-delivery
timing and assessment deadlines are independent of the draw gate.

Compared with prior caps of 1.5 and 1.6, a ratio of 1 reduces drawing-buffer
pixel counts by approximately 56% and 61% respectively on high-DPI constrained
devices. These are calculated buffer sizes, not measured battery or total
memory savings. Tests cover the pure policy, 30 FPS pacing, visibility
suppression, resumption and actual balanced canvas dimensions for all twelve
rooms in emulated phone viewports.

### Prof. CEPRES instructor framework (Phase 2E.1)

The five quantitative chemistry workbenches now share a virtual instructor
panel with a concept explanation, learning objective, formative competency
indicators from the existing assessment (when available), and an instrument
close-up demonstration. This first implementation uses static educational
cards and existing room guidance, not generative AI. The demonstration only
selects the existing camera view; it never submits a practical action,
populates an answer or changes a recorded measurement. The original
instructor avatar and accessible practical controls remain in place.

Existing guidance permissions determine visibility: guided practice and
explicit optional guidance enable the panel; formal examination and
unassisted independent practice clear its instructional content, hide the
panel and disable the demonstration action. Tests cover all five lesson
cards, mobile demonstrations, unchanged notebook evidence, competency
progress and guided/independent/formal visibility. The server remains the
authority for examination actions and scores.

### Prof. CEPRES across immersive rooms (Phase 2E.2)

The seven remaining rooms now share the instructor panel, using their existing
rubric or competency report rather than adding assessment rules. The Applied
Skills Studio has separate teaching cards for synthetic engineering, inert
medical equipment orientation and TVET alignment. Across twelve room pages
there are fourteen activity-specific cards.

The clean-water, introductory titration and plant microscopy demonstrations
select the room overview, because the existing inspection control can affect
practical evidence. The other four rooms use their camera-only close-up
controls. Browser checks verify the selected camera button is invoked, the
practice notebook and completed steps remain unchanged, and actual practice
can update competency indicators. At this stage the legacy rooms did not
implement the formal examination transport; the instructor hid and cleared
its content if an examination query marker was present. Phase 2F.1 extends
the actual server-controlled examination transport to the water room. The
marker alone does not turn other legacy practice rooms into formal exams.

### Sequenced instruction and optional narration (Phase 2E.3)

All fourteen instructor cards now provide a three-step sequence: learning
objective, concept explanation and a non-graded multiple-choice knowledge
check. Incorrect responses offer a conceptual hint and a review action;
the learner may retry, while a correct response marks the concept check
complete for the current guided session. These formative responses do not
modify the practical notebook, competency rubric, examination score, or
server records. The content is static and simulation-only.

Read-aloud uses the browser speech synthesis API only on explicit learner
request, and only if a local English voice is available. The text remains
available without a supported voice; no text is sent to an external
narration service by this implementation. Narration stops when navigating
lesson steps, closing the lesson, losing guidance permission, hiding the
document or leaving the page. Formal examination and unassisted practice
remove lesson content and clear the local knowledge-check state.

Automated tests verify all fourteen questions, local-voice selection and
cancellation with a simulated speech engine, and real browser navigation,
incorrect-answer remediation, correct-answer feedback, text fallback,
unchanged practical evidence, and guidance resets. Audible speech quality
still requires a physical-device check.

### Contextual local tutoring and adaptive recommendations (Phase 2E.4)

All fourteen activities now include a bounded question-and-answer panel
covering learning objectives, concepts, evidence, progress and review.
Typed questions are resolved against approved topic phrases and a
subject-specific concept alias; unsupported requests receive a transparent
fallback. The implementation is deterministic, not generative AI. Questions
are handled locally without network calls, are cleared after submission,
and are not stored in institutional records.

The recommendation uses the current lesson step, formative attempts,
concept-check completion and existing competency indicators. After an
incorrect choice it recommends revisiting the current concept; after
completion it suggests the next undemonstrated competency or reflection.
Following a lesson recommendation changes only the lesson step. It does
not submit apparatus actions or grade evidence. Turning guidance off clears
both the tutor answer and recommendation, including the local form and
attempt history. Formal examination protections remain unchanged.

Tests cover fourteen subject contexts, supported and unsupported typed
questions, adaptive review, next competency, local progress feedback and
guidance denial. Browser tests exercise the complete remediation flow and
verify the practical notebook remains unchanged.

### Clean-water practical examination (Phase 2F.1)

The existing water classroom now offers a separate clean-water measurement
examination through the common faculty dashboard. The server selects one
of four fixed assignments (30, 50, 70 or 100 mL), maintains independent
attempt state and advances virtual fill, transfer and drain from server
time. The adapter stops flow on submission and clamps progression to the
original deadline, including a recovered attempt. The live practice
classroom remains unchanged.

The water room consumes the assigned state through the existing immersive
examination client. The learner can use the 3D room or accessible action
menu, with a separate stop-flow control. Whilst in formal mode, the
instructor, corrective progress, local assignment changes and local
portfolio export are suppressed. Correctness and target achievement are
not included in the formal student's recorded observations until faculty
review. The examination dashboard supplies faculty approval and approved
report export. This is an educational pilot, not a proctoring or
institutional grading certification.

The deterministic model tests complete all four randomized assignment
variants at 100/100 and verify the exact flow cutoff across restored
deadlines. The browser test configures a water classroom, completes a
mobile attempt through its visible controls, reloads and resumes an
attempt, measures and records the virtual water, cleans up the apparatus,
submits, and checks faculty approval and the report. Persistent-service
recovery includes the water adapter.

### Introductory titration practical examination (Phase 2F.2)

The existing introductory chemistry classroom can configure a separate,
server-controlled examination for its existing virtual titration model.
The assignment is fixed; the model and scoring rules remain unchanged.
The server advances simulated dispensing from elapsed server time, stops
flow on submission, and clamps progression to the original deadline,
including restored attempts. The student projection includes observable
state but omits the assessment verdict, endpoint correctness and event
history until review.

The immersive room uses the existing faculty-configured exam transport,
with a dedicated stop-flow control and suppression of instructional
guidance, corrective progress, local reset and portfolio export during
formal attempts. Students can reload and resume their original attempt.
The faculty dashboard continues to control approvals and report export.

Model tests cover complete simulated scoring, restricted projection,
approval and restored deadline flow cutoff. Browser tests exercise the
mobile examination controls, reload, server-timed dispensing and
restricted observations, using the companion model tests for exhaustive
setup coverage. Persistent recovery includes the introductory adapter.

### Physics practical examination (Phase 2F.3)

The physics classroom now supports the existing ideal circuit comparison
as a fixed, server-controlled examination. The existing virtual model,
interlocks and competency rubric are reused without changes. The student
projection includes observable circuit and measurement state and the
learner's saved interpretation, but excludes internal action history.
Formal examination mode suppresses instructor guidance and corrective
progress while retaining observed simulation results.

Interpretation text is bounded to 2000 characters and explicitly saved
to the active server attempt. The immersive client warns about unsaved
drafts and prevents manual submission until the draft matches the
acknowledged server state. Reload restores saved interpretation and the
original deadline; the approved report includes the interpretation.
No real-world circuit operation is involved.

Tests cover the existing virtual model, interlocks, scoring, bounded
interpretation, locked submissions, mobile browser observations, explicit
server acknowledgment, reload and faculty approval. Persistent recovery
includes the physics adapter and saved interpretation.

### Prepared plant microscopy examination (Phase 2F.4)

The plant classroom now supports a fixed server-controlled examination
using only the existing synthetic prepared onion and leaf diagrams. No
biological preparation, culture or real material is involved.

During a formal attempt, an observation is recorded even if the selected
structures or synthetic field are incomplete. The server retains readiness
and completeness indicators for scoring and review, but the student's
projected observation includes only the specimen, magnification and
selected features. The competency rubric requires ready, complete
observations; merely recording an incomplete observation does not earn
specimen competency credit. Existing practice feedback is unchanged.

The immersive client supports timed attempts, hidden instructor and
corrective progress, explicitly saved interpretation and a submission
guard for unsaved drafts. Persistent recovery preserves the original
deadline and saved interpretation. Faculty approved reports retain the
reviewed evidence. Automated tests cover incomplete observation capture,
restricted verdicts, complete synthetic-model assessment, mobile diagram
rendering, reload, faculty approval and persistent recovery.

### Mechanical workshop examination (Phase 2F.5)

The existing dimensionless, unpowered mechanical trainer now supports
three server-selected examination assignments: standard assembly,
precision assembly and synthetic fault diagnosis. The selected challenge
is fixed for the attempt; learners cannot switch practice modes. Existing
virtual component, observation, interlock and competency models are reused.

The formal-room presentation suppresses the preliminary score,
competency checklist, corrective assistance and explicit diagnosis hints.
Observable virtual measurements and the existing controls remain
available. The server returns a neutral state-unavailable message for
disallowed formal model actions rather than corrective instructions.
Saved notes are bounded, and manual submission is blocked while a draft
is unsynchronized. The approved report includes the interpretation.

Deterministic tests verify all three assignments, fixed mode, restricted
feedback, complete scores, review and locking. Browser acceptance
exercises a server-selected assignment, mobile controls, observations,
notes, reload and faculty approval; persistent recovery retains the
assigned challenge, original deadline and interpretation. This is
simulation only, not real machinery servicing or safety certification.

### Agricultural water-flow examination (Phase 2F.6)

- Configure an irrigation spatial classroom through the practical examination dashboard.
- The server selects either a two-setting comparison or a simulated restriction investigation. The assigned mode cannot be changed during an attempt.
- The existing immersive clean-water bench supports guided, independent and formal modes; formal mode suppresses instructional hints, scores, corrective drop feedback and local export/reset.
- Five-second virtual trials advance from server time, with bounded advancement, automatic flow closure, duplicate-record prevention and observations retained across reloads.
- Interpretation is saved explicitly to the attempt; unsaved changes block submission in the immersive room. Faculty review and approved reports use the authoritative server assessment.
- Recovery preserves the original assignment, deadline, recorded state and interpretation. The trainer is a synthetic illustration; its rates are not field irrigation specifications or certification.
- Model acceptance covers both assignments at 100/100, timed flow, restricted feedback, fixed assignment, note bounds and locked review. Browser acceptance exercises the randomly assigned workflow, mobile controls, reload and approved report.

### Applied Skills Studio examinations (Phase 2F.7)

- Lecturer configuration and student examination links support the three existing synthetic studios: dimensional measurement, inert monitor exterior identification and component alignment.
- The assigned scenario is fixed by the classroom. The server owns the recorded responses, deadline, scoring and review.
- Formal responses are committed without correctness hints: recorded gauge readings, selected exterior regions and confirmed component pose are scored upon submission. Guided practice retains its original correction workflow.
- Formal rooms disable scenario switching, reset and local report export, hide the teaching/progress panels, and use neutral visual indicators. The unrelated ungraded handling rehearsal is omitted from the exam.
- Model tests cover correct and incorrect responses, duplicate prevention, guided practice and locking. Mobile browser tests cover all three scenarios, saved evidence, reload, faculty approval and authorized report export. Recovery verifies persisted readings and original deadline.
- Models are stylized educational exercises only: no clinical operation, actual equipment tolerances or physical competency certification.

### Unified faculty assessment dashboard (Phase 2G.1)

- A lecturer can explicitly add authorized classroom sessions in the same tab and combine live examination summaries across the supported laboratories. Current classroom review remains in the existing practical examination page.
- Fetches use each classroom's existing lecturer authorization. Unavailable or unconfigured rooms are identified; a student view does not load faculty summaries.
- Counts distinguish active, awaiting review, approved and returned attempts. Approved model mean and pass rate exclude unapproved attempts; learner counts are classroom participations, not unique individuals.
- Laboratory and mode filters apply to the displayed summary and anonymous JSON export. No named learner results, bearer credentials or classroom codes are included in the export.
- Selected classroom credentials are held in the tab's session storage, not permanent institutional storage. Remove a room or close the tab when finished. This pilot does not establish cross-institution identity or permanent academic grades.

### Student competency portfolio (Phase 2G.2)

- The student portfolio obtains faculty-approved records directly from the existing role-scoped classroom report endpoint. It checks the classroom and learner identity of each record and excludes pending and returned attempts.
- Students can explicitly collect their own authorized classroom sessions in the same browser tab. Display names are not verified institutional identifiers; the portfolio is a pilot evidence collection, not an official academic transcript.
- Activity filters, distinct model and faculty rubric scores, review date, lecturer display name and observation counts support a printable transcript and private JSON download. Exports omit classroom credentials and room codes.
- The tab stores selected classroom session credentials only; no named records are persisted by the portfolio. Remove the selected sessions or close the tab when finished, and do not use a shared browser tab.
- Unit and browser acceptance tests cover approved-only records, unrelated learners, pending exclusion, multi-classroom comparison, filtering, printing, private export and role separation.

### Configurable competency assessment rubrics (Phase 2G.3)

- Lecturers configure 1–30 criterion labels and whole-number weights totaling 100 before registering a practical. Activity suggestions and standard defaults are available; configured criteria are immutable for that classroom.
- Optional competency threshold (1–100) is disclosed to learners, stored with the examination and included in approved reports. When configured, approval requires scores for every criterion.
- The server computes the weighted faculty rubric score and threshold outcome. Approval confirms the review, not necessarily competency; a result below threshold is explicitly recorded as not met. The automated simulation score and pass outcome remain unchanged.
- Legacy classrooms continue without a faculty threshold; default criteria and optional rubric scoring remain compatible. The student portfolio displays the faculty competency outcome separately.
- Validation, threshold boundaries, weighted calculation, immutable configuration, role-scoped report, browser editing and persistent recovery are exercised by automated tests.

### Academic quality assurance analytics (Phase 2G.4)

- The faculty dashboard derives approved-attempt metrics from the same authorized classroom snapshots, with separate model pass rate, faculty rubric mean, rubric coverage and configured-threshold achievement.
- Discipline and laboratory comparisons are attempt-weighted, not rankings or unique student counts. Monthly trends use UTC faculty approval dates. Missing scores and absent competency thresholds are excluded from their respective denominators.
- Criterion gap indicators group identical laboratory, label and weight definitions and report the mean scored criterion and percentage-point distance to 100. The gap is diagnostic rather than an official competency threshold.
- Filtering by laboratory and mode applies to all QA tables and aggregate JSON export. No learner names, classroom IDs or credentials are exported; criterion labels and small cohorts should be reviewed before external sharing.
- Scope is selected lecturer-authorized pilot classrooms, not an institution-wide identity or official academic reporting system. Tests verify calculations, exclusions, grouping, export, browser layout and role separation.

### Phase 3A.1 — Synthetic sucrose refractometry

The physical chemistry activity adds an interactive optical instrument, blank and teaching-standard calibration, two sample readings, cleaning between trials, concentration calculation and an observation record. Three synthetic assignments are supported. Values are illustrative teaching data, not certified calibration or real instrument performance. The displayed half-range is a repeatability indicator, not a complete uncertainty budget.

Guided and independent learning remain separate from timed, server-graded examinations. Formal feedback is restricted until faculty review; approved results enter the existing assessment and competency workflows. The general chemistry classroom hosts this activity. Institutional evidence allowlisting is a separate release decision and has not been expanded here.

Regression coverage includes engine cases, 3D reference drag, reload, restricted formal feedback, faculty approval, mobile learning and persistent recovery.

### Phase 3A.2 — Synthetic visible-light spectrophotometry

Three virtual food-dye assignments illustrate wavelength comparison, blank correction, three-point calibration, linear fitting through the measured blank, repeat observations and concentration estimation. The calibration plot shows only measured standards and the fitted line; derived sample analysis is restricted in formal examinations until faculty approval. The repeatability half-range is not a full uncertainty budget. All optical data are synthetic and not certified instrument measurements.

The activity uses the existing quantitative chemistry classroom, faculty review, competency reporting and recovery infrastructure. CNTE enrollment and institutional evidence eligibility remain unchanged.

### Phase 3A.3 — Synthetic pH and conductivity comparison

The paired virtual meter station supports three synthetic samples, two pH reference checks and one conductivity reference check, repeated paired observations, probe clearing, separate means and repeatability half-ranges, graphical display and notebook recording. The data are illustrative, not certified instrument measurements or a basis for determining drinking-water safety. Guided practice remains distinct from formal server-graded exams and faculty review. Existing classroom reporting, assessment and recovery workflows are used without changing CNTE enrollment or evidence eligibility.

### Phase 3A.4 — Synthetic paper chromatography

The virtual chamber, draggable paper strip, staged animated separation and virtual ruler support three fictional food-color mixtures. Learners record the front and band migration distances, calculate two dimensionless retention factors and save their observation. All chromatograms are synthetic and not certified identification data. The existing guided learning, server-graded examination, faculty review and recovery workflows apply. CNTE enrollment and institutional evidence eligibility are unchanged.

### Phase 3A.5 — Synthetic optical rotation and polarimetry

The virtual polarimeter uses an adjustable analyzer and relative intensity model with a fictional blank and teaching reference. Three synthetic assignments support two repeated angle observations, concentration estimation and repeatability half-range. The recorded angle chart is accessible alongside the 3D instrument and buttons. These are illustrative values, not certified optical rotation or concentration measurements. Guided and independent practice are separated from server-graded examination and faculty approval; CNTE enrollment and institutional evidence eligibility are unchanged.

### Phase 3A.6 — Synthetic mass-loss gravimetry

The virtual analytical balance supports a teaching reference, empty dish, initial gross mass and three staged observations for fictional samples. Students estimate percentage mass loss on an initial net-mass basis and compare the final two readings. The graph shows recorded gross masses; the final stage difference is a stability indicator. A resolution-only standard uncertainty is calculated by propagating independent uniform rounding at 0.001 g through the mass-loss ratio; neither is a complete uncertainty budget. No actual drying or heating is simulated as a real-world protocol. Guided learning, server-graded exams, faculty review and restart recovery use existing workflows. CNTE enrollment and institutional evidence eligibility are unchanged.

### Phase 3B.1 — Ideal geometrical optics

The physics classroom now supports two converging-lens assignments and one concave-mirror assignment. A virtual element can be mounted, two object distances selected and the screen adjusted in 0.1 cm steps. The paraxial diagram displays the ray endpoints on the movable screen; the reflected path is unfolded for the mirror. Students record two sharp-image observations, calculate mean focal length and first-trial magnification magnitude, and compare the focal-length half-range. All light and measurements are virtual; this is not a real optical instrument specification. Formal assessment remains restricted to the physics classroom, with existing faculty review and recovery. CNTE institutional evidence eligibility is unchanged.

### Phase 3B.2 — Ideal inclined-plane motion

The physics classroom supports three assigned pairs of low-speed virtual cart slopes. Students position a draggable cart, observe simulated one-metre motion and timing-gate readings, compare velocity-time traces and estimate acceleration from displacement and elapsed time. The ideal model omits friction and rotational inertia. Animated motion is illustrative; server-side observations are deterministic and recovered after restart. Guided learning, formal exams and faculty review remain separate. CNTE enrollment and evidence eligibility are unchanged.

### Phase 3B.3 — Ideal simple pendulum

The physics classroom supports three sets of three virtual pendulum lengths. Students mount a bob, observe synthetic ten-oscillation times, plot period squared against length and estimate gravity via a fit through the origin. The animation is time-compressed; the small-angle model omits air resistance and pivot friction. The half-range of individual gravity estimates is illustrative and not a full uncertainty budget. Server observations, guided practice, formal exams, faculty review and restart recovery are supported; CNTE enrollment and evidence eligibility are unchanged.

### Phase 3B.4 — Ideal spring elasticity

The physics classroom supports three fictional linear spring assignments. Students mount a virtual spring, capture its unloaded reference, attach and remove three low virtual loads, record extension, fit force versus extension through the origin and calculate the final elastic energy. The 3D helix changes length with the simulated load. All values are illustrative and not real component specifications. Server grading, faculty approval and recovery use existing workflows; enrollment and evidence eligibility remain unchanged.

### Phase 3B.5 — Conservation and transfer of energy

The physics classroom supports three fictional low-energy cart assignments. Students compare a smooth track and a dissipative track, inspect potential, kinetic, thermal and total energy along the descent, and estimate final kinetic energy and dissipated percentage. Dissipation is a synthetic fraction rather than a real friction model, and animation timing is schematic. Total energy is conserved to rounding precision throughout the virtual model. Server grading, faculty review and restart recovery are supported without changing CNTE enrollment or evidence eligibility.

### Phase 3B.6 — Ideal standing waves and sound analogy

The physics classroom supports three fictional media. Students mount a virtual generator, tune frequency for the first three harmonics, vary visual amplitude, record adjacent node spacing and estimate mean wave speed. The profile and interference-component graphs illustrate superposition; an optional longitudinal particle view is a schematic sound analogy, not real acoustic data or sound generation. The model is ideal and the observed half-range is not a full uncertainty budget. Server grading, faculty approval and restart recovery are supported; CNTE enrollment and evidence eligibility are unchanged.

### Phase 3B.7 — Ideal open-tank hydrostatics and buoyancy

The physics classroom supports three synthetic liquids. Students mount a virtual probe, record gauge pressure at three depths, compare buoyant force for two displaced volumes and estimate density from the pressure-depth slope. The buoyancy graph and predicted force illustrate Archimedes' principle. All values are fictional low-pressure open-tank observations, not real apparatus specifications. Examination recovery and faculty approval use existing workflows, without changing enrollment or evidence eligibility.

### Phase 3B.8 — Ideal electromagnetic induction

The physics classroom supports three fictional low-voltage coil assignments. Students mount a virtual coil, record a stationary reference, compare slow and fast approaches and a reversed magnetic-flux change, and estimate the mean flux-linkage change magnitude from signed average voltage and duration. Field loops and magnet motion are schematic, not measured fields or hardware specifications. The model uses synthetic observations, not a real electrical design. Faculty approval and restart recovery use existing workflows; enrollment and evidence eligibility are unchanged.

### Phase 3B.9 — Synthetic cooling, insulation and thermal expansion

The physics classroom supports three fictional thermal assignments. Students mount a virtual sensor, compare two ideal cooling curves, record three synthetic rod temperatures and lengths, then calculate their final cooling difference and linear expansion coefficient. The two graphs show recorded temperatures and rod extension; visual expansion is exaggerated. All data are synthetic, not real material or heating specifications. Formal server grading, faculty review and recovery use existing workflows without changing enrollment or evidence eligibility.

### Phase 3B.10 — Synthetic virtual electronics

The physics classroom supports three fictional low-voltage electronics assignments. Students mount a virtual module, record four diode readings, capture an ideal charging trace and estimate final forward current and time constant. The two graphs and oscilloscope-style display use synthetic data and are not real component or wiring specifications. Formal grading, faculty approval and restart recovery use existing workflows; enrollment and evidence eligibility remain unchanged.

### Phase 3C.1 — Prepared synthetic cell biology diagrams

The plant microscopy classroom also supports three stylized nonclinical diagrams: leaf, root and animal cell. Students mount an illustrative slide, select overview/detail and focus settings, identify three numbered structures and estimate illustrated width from scale divisions. No actual biological material, specimen preparation, diagnosis or live work is involved. The existing plant activity remains the default; faculty review and restart recovery use established workflows. Enrollment and institutional evidence eligibility are unchanged.

### Phase 3C.2 — Prepared synthetic plant and animal histology

The biology classroom supports four stylized normal-tissue diagrams: leaf layers, a simplified stem vascular region, epithelial sheet and muscle fibers. Students mount an illustrative slide, adjust the diagram view, classify tissue, identify numbered structures and estimate the illustrated region width. No clinical or live specimen work, processing or diagnostic interpretation is involved. Faculty review and restart recovery use existing workflows; enrollment and institutional evidence eligibility are unchanged.

### Phase 3C.3 — Conceptual cell division illustrations

The biology classroom supports three fictional assignments of stylized mitotic stage diagrams, a simplified idealized meiosis outcome comparison, an invented 20-icon counting exercise and percentage calculation. Practice includes a conceptual animated sequence; it is hidden during formal assessment. No cellular material, biological experimental procedure, live-cell work or actual growth measurement is involved. Faculty grading and recovery use existing workflows, without changing enrollment or evidence eligibility.

### Phase 3C.4 — Conceptual genetics and inheritance

Three invented symbolic assignments use 2×2 and 4×4 interactive Punnett squares to teach idealized probability distributions. Reference percentages are 75%, 50% and 56.25%; the scoring tolerance is 0.05 percentage points. The notebook locks on recording, and formal exam mode suppresses guidance and solved charts until faculty approval. These are abstract letter tokens, not data about actual organisms or instructions for biological manipulation. The existing biology classroom, enrollment and evidence eligibility remain unchanged.

### Phase 3C.5 — Fictional ecology and population dynamics

Three fixed illustrative island datasets teach sequential observation, conceptual population plateaus, percentage change, richness and Simpson diversity (1 − Σp²). The scenarios involve invented icons only, not real organisms, growth experiments or ecological forecasts. The percentage-change tolerance is 0.1 percentage points, and the diversity tolerance is 0.001. Formal attempts use the existing server-authoritative notebook, review and restart recovery. Enrollment and institutional evidence eligibility remain unchanged.

### Phase 3C.6 — Conceptual plant anatomy and physiology

Three stylized diagrams (leaf, stem and root) teach structural identification and broad conceptual functions, including photosynthesis, absorption, transpiration and transport. Fictional marked-icon arithmetic uses fixed illustrative counts only. The accessible numbered markers, notebook, independent and guided practice, formal attempt validation and faculty review reuse the established classroom mechanisms. No real plant experiment, growth optimization or specimen procedure is modeled. Institutional enrollment and official evidence eligibility remain unchanged.

### Phase 3C.7 — Fictional environmental biology and ecosystem assessment

Three fictional park datasets present sequential site observations of green, litter and other icons. Learners calculate green-icon percentages and compare illustrative values in accessible charts. No real ecological measurements or conclusions about ecosystem health are represented. Formal attempts, notebook, faculty review and restart recovery preserve the existing pilot boundaries and enrollment rules.

### Phase 3C.8 — General microbiology concepts

Three fixed abstract illustration sets present round, rod-like and curved geometric icons for broad descriptive vocabulary, arithmetic and general safety awareness. No real specimens, species identification, diagnosis, experimental methods, cultivation or biological growth work is represented. Formal attempts use the existing biology classroom, server-authoritative validation, notebook and faculty review without changing institutional enrollment or evidence eligibility.

### Phase 3C.9 — Human anatomy and physiology concepts

Three isolated symbol galleries introduce broad respiratory, digestive and circulatory concepts and fictional icon arithmetic. The illustrations do not map anatomical locations, give clinical measurements, or depict procedures, diagnosis or injury. Existing guided practice, formal examination, digital notebook, faculty review and recovery mechanisms are reused without changing institutional access or evidence eligibility.

### Phase 3C.10 — Comparative animal biology

Three illustrative bird, fish and mammal feature galleries introduce broad structural vocabulary and representative adaptations. Fixed invented icon counts provide percentage exercises. The illustrations do not represent real animal measurements or handling procedures; examples are deliberately not generalized to all members of a group. Formal examination, notebook, faculty review and recovery reuse the existing pilot mechanisms.

### Phase 3D.1 — Medical laboratory QA and QC concepts

Three fictional dashboard charts teach observation, arithmetic mean, inclusive arbitrary-point reference bands, flag counting and documentation for instructor review. These examples contain no clinical readings, actual acceptance limits, diagnosis, calibration or medical-device operating procedures. This additional activity is available in the medical training classroom without changing its default inert-equipment orientation or institutional enrollment rules.

### Phase 3D.2 — Medical equipment and instrumentation concepts

Three generic inert illustration sets introduce exterior display, housing and inventory-documentation vocabulary. Numbered symbols and fictional counts support accessible recognition and arithmetic; they do not represent functioning clinical devices or operating, servicing or calibration procedures. Formal assessment and faculty review reuse the medical training classroom without changing institutional access or evidence eligibility.

### Phase 3D.3 — Medical laboratory records and information management concepts

Three invented equipment-inventory ledgers teach sequential record inspection, recognition of missing fields, completeness percentages and responsible documentation. The exercise contains no patient, specimen or clinical data, and does not connect to institutional systems. Formal attempts, notebook, faculty review and recovery preserve the pilot boundaries.

### Phase 3D.4 — Laboratory inventory and resource management concepts

Three invented stationery stock tables introduce expected and observed counts, matching, shortage and surplus classification, observed totals and reconciliation for review. Learners can compare graphical totals and use the shared opt-in spoken instructor. No real inventory, biological materials or clinical systems are involved. The existing medical classroom, formal attempt, faculty review and recovery mechanisms apply.

### Phase 3D.5 — Laboratory safety and professional ethics concepts

Three fictional classroom scenario sets introduce conceptual warning awareness, privacy, honest documentation and respectful conduct. Learners identify professional responsibilities, count warning-awareness scenarios, and save their fictional responses for faculty review. The shared voice instructor and restricted formal examination controls apply; no real-world laboratory procedures, handling or clinical guidance are included.

### Phase 3D.6 — Laboratory mathematics and data interpretation

Three dimensionless invented series teach mean, median, range, population standard deviation and percentage at or above an arbitrary reference number. Graphs display observed values, while formal attempts restrict guidance and hide the calculated answers pending faculty approval. No patient measurements, diagnostic conclusions or clinical thresholds are involved.
