# CNTE-VSL expansion quality standard
Date: 2026-12-03
Baseline: 73f53e5b5ecbd7dbfb014fe3b22d6d0269cd0305
Scope: isolated expansion branch only; no production, DNS, deployment, existing student records or CNTE/CALE changes.

## Phase 0 release gates
- Record baseline source and test inventory; retain existing laboratory routes and capabilities.
- Investigate failed scientific workflow 47145585994 and container workflow 47145586046. A job without execution steps is not evidence of a model failure. Obtain runner annotations or run equivalent tests independently.
- Run Node 22 with npm install --ignore-scripts --no-package-lock, npm test, npm run test:integration. Record actual results, environment and commit. Never claim pass on unexecuted tests.
- Run browser acceptance for lecturer and two isolated students, including object transfer, reconnection, privacy, independent workbenches and feedback.
- Verify mouse, touch, keyboard, low-bandwidth operation, offline boundaries, and persistent evidence.
- Obtain specialist validation and safety review; distinguish idealized models from calibrated instruments. No formal clinical or practical certification solely from simulation.
- No merge or production rollout until reviewed and authorized.

## Common laboratory contract
Each new practical needs a stable ID and version, objectives, prerequisites, curriculum mapping, safety gates, equipment inventory, spatial interactions and accessible equivalents, deterministic scientific model, units and valid ranges, calibration and uncertainty where applicable, recoverable errors, observation logs, rubric, independent and guided modes, report and portfolio evidence, and test cases. Live collaboration and examination mode require server-side authorization and validation. All state changes must respect existing classroom isolation and synchronization.

## Acceptance evidence
For every practical record: numerical reference cases with sources and tolerances; invariant and edge-case tests; procedure and safety tests; browser workflow checks; accessibility and device checks; specialist signoff; known limitations. No regression in existing laboratories. Never imply approval from exam bodies without evidence.

## Expansion sequence
1. Chemistry: 8 areas / 20 proposed practicals.
2. Biology: 9 / 20.
3. Physics: 8 / 20.
4. Medical Laboratory: 10 / 26.
5. Automechanics: 10 / 26.
6. Computer Science: 12 / 30.
Total: 57 areas and 142 proposed practicals, including overlaps with existing labs. Deduplicate before implementation.

## First flagship: General Chemistry
Reuse existing titration room, water measurement room, object manipulation, physical constraints and report archive where verified. First increment: apparatus identification, mass/volume/density and standard solution preparation, followed by pH, titration enhancement, filtration, crystallization, water hardness, reaction rates and solubility. Build reusable balance, graduated cylinder, volumetric flask, pipette and reagent inventory components. Preserve legacy routes until replacement passes acceptance.
