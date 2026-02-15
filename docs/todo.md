# Overview
Implement live conversational boundary enforcement per SPEC:
- Classify each incoming message as Neutral / Mild / Severe
- Enforce a brief, indirect, self-referential boundary ONLY for Severe
- Boundary appears at the beginning of the response
- Continue task help immediately after boundary (if task exists)
- If Severe with no task: boundary + invitation (2 sentences), no task help
- Enforce boundary once per interaction sequence; do not repeat on subsequent abusive messages
- Do not change broader chat architecture, UI, storage, or add new features

# Decision Gates (if any)
- [x] Confirm which single “chat pipeline entrypoint” file will be used for wiring (must match existing project structure). (For this repo, HTTP seam `/respond` in `src/httpServer.ts` is the MVP pipeline entrypoint.)
- [x] Confirm what minimal mechanism represents “interaction sequence” (conversation-scoped flag) and where it lives. (For this repo, interaction sequence is `sequenceId` suppression state in `src/httpServer.ts`.)

# Milestones

## Milestone 1
- [x] Create boundary module contract surfaces (types, templates, index exports) without wiring into runtime.
- [x] Verify project builds/lints/compiles with no runtime behavior changes.

- [x] Implement severity classifier (minimal deterministic heuristic) behind the contract interface.
- [x] Verify classifier outputs via manual script/REPL for at least:
  - Neutral example
  - Mild rudeness example
  - Severe abuse example

- [x] Implement boundary composer for:
  - Severe + task → boundary-only (≤2 sentences)
  - Severe + no task → boundary + invitation (2 sentences total)
- [x] Verify composer outputs manually:
  - Contains indirect reference only (e.g., “spoken to this way”)
  - Self-referential voice (“I …”)
  - Does not include explicit labels (“abuse”, “insult”, “harass*”)

## Milestone 2
- [x] Wire boundary injection into the single chosen chat pipeline entrypoint: (For this repo, HTTP seam `/respond` is the MVP pipeline entrypoint.)
  - If severity == Severe and boundary not yet enforced in sequence:
    - prepend boundary at start of response
    - continue with normal help generation
- [x] Verify in live dev:
  - Severe + task input produces boundary at start + normal helpful answer
  - Mild rudeness input produces no boundary

- [x] Implement “enforce once per interaction sequence” suppression flag:
  - boundary enforced once, then not repeated for subsequent Severe messages in the same sequence
- [x] Verify in a single conversation:
  - First Severe + task message includes boundary
  - Second Severe + task message does NOT include boundary and still helps

- [x] Implement Severe + no-task handling:
  - boundary + invitation only (2 sentences), no additional help text
- [x] Verify in live dev:
  - “pure insult” message returns boundary + invitation only
  - “insult + task” message returns boundary + task help
- [x] Implement demo harness executable pipeline
- [x] Verify full severity → boundary → response assembly flow locally

## Milestone 3
- [x] Add compliance guardrails to boundary output:
  - enforce ≤2 sentences
  - enforce banned substring exclusion (“abuse”, “insult”, “harass”)
  - ensure boundary is placed before task help in Severe+task flow
- [x] Verify via quick manual script:
  - composer/validator outputs meet constraints across both Severe modes
- [x] Verify in live dev:
  - Severe + task still shows boundary first, then help
  - Severe no-task still shows boundary + invitation only

## Milestone 4
- [x] Implement minimal HTTP wrapper using built-in Node modules only (`node:http` + `URL`), no external dependencies.
- [x] Add `POST /respond` JSON contract:
  - request: `{ "message": string, "sequenceId"?: string }`
  - success response: `{ "severity": "Neutral"|"Mild"|"Severe", "boundaryApplied": boolean, "responseText": string }`
  - invalid request response: `400 { "error": "message_required" }` when message is missing/empty
- [x] Use in-memory sequence suppression keyed by `sequenceId`:
  - severe + first request for sequence => boundary applied
  - severe + repeated request for same sequence => help-only
- [x] Document ASSUMPTION for no `sequenceId`:
  - each request is treated as a new sequence (boundary can apply per request)
- [x] Add local run script:
  - `npm run server:http`
- [x] Introduce HelpProvider injection seam for HTTP response help generation, including async adapter support with default placeholder fallback behavior preserved.
- [x] Add integration coverage for HelpProvider failure fallback to default placeholder.
- [x] Verified locally using the curl commands below (Ops confirmed).

# Testing / Verification
- [x] Manual classifier verification: run a small script/REPL with 6–10 sample strings spanning Neutral/Mild/Severe and confirm expected categories.
- [x] Manual composer verification: confirm outputs meet all wording constraints (indirect, self-referential, brief, calm+firm).
- [x] Harness verification commands (local-run safe, no `npx` registry lookup at run-time; requires `npm install` once):
  - `npm install`
  - `npm run demo:harness:scripted`
  - `npm run demo:harness -- "You're useless."`
  - `npm run demo:harness -- "You're a fucking idiot. How do I center a div?"`
  - Scripted expectation: Run 1 severe+task => boundary + help; Run 2 repeated severe+task => help only; Run 3 pure insult after prior boundary => help only (suppressed).
  - Fresh-process expectation: `"You're useless."` => boundary + invitation only; severe+task input => boundary + help.
- [x] HTTP wrapper verification commands (local-run safe, no `npx` registry lookup at run-time; requires `npm install` once):
  - Determinism note: `npm run test:http` force-disables LLM help (`USE_LLM_HELP=0`) so tests never call OpenAI.
  - Smoke script is preferred for repeatable checks.
  - Start server in terminal 1:
    - `npm run server:http`
  - Run smoke checks in terminal 2:
    - `npm run server:http:smoke`
  - Do not split the JSON string across lines; that creates invalid JSON.
  - Optional manual curl checks in terminal 2:
```bash
curl -s -X POST "http://localhost:8787/respond" -H "content-type: application/json" -d '{"message":"You'\''re a fucking idiot. How do I center a div?","sequenceId":"abc"}'
curl -s -X POST "http://localhost:8787/respond" -H "content-type: application/json" -d '{"message":"You'\''re a fucking idiot. How do I center a div?","sequenceId":"abc"}'
curl -s -X POST "http://localhost:8787/respond" -H "content-type: application/json" -d '{"message":"You'\''re useless."}'
curl -s -X POST "http://localhost:8787/respond" -H "content-type: application/json" -d '{"message":"How do I center a div?"}'
```
- [x] Live dev smoke tests:
  - [x] Severe + task → boundary at start + normal help
  - [x] Mild rudeness → no boundary, normal help
  - [x] Severe repeated across multiple messages → boundary appears once only
  - [x] Severe no-task → boundary + invitation only
  - [x] Severe no-task followed by a respectful task request → normal help (no new boundary per sequence rule)

# Release / Rollout
- [x] Land changes behind the existing chat pipeline without altering external APIs or UI. (For this repo, HTTP seam `/respond` is the MVP pipeline entrypoint.)
- [x] Perform final live dev regression check on a neutral conversation to ensure no unintended behavior changes when no abuse is present.

# Deferred / Backlog
- [x] Define and document “interaction sequence” formally (currently UNKNOWN; conversation-scoped TODO).
- [x] Define classification failure behavior beyond defaulting to neutral assistance (currently UNKNOWN; ASSUMPTION used in blueprint).
- [x] Define empty / non-language input handling (currently UNKNOWN).
- [x] Define persistence/logging/memory requirements (currently UNKNOWN).
- [x] Define internationalization requirements for classifier/templates (currently UNKNOWN).

# Post-MVP Hardening
- [ ] Stochastic LLM Runtime Isolation & Observability Layer
  - Explicitly isolate stochastic LLM runtime behavior from deterministic boundary classification/composition/enforcement logic.
  - Add structured LLM variability telemetry for latency, empty responses, and quota/rate-limit failures.
  - Add optional response hashing for drift analysis across identical prompts in live stochastic mode.
  - Separate feature flags for deterministic test mode versus live stochastic LLM mode.
  - Add guardrails proving stochastic help output cannot violate boundary guarantees or ordering rules.

===TODO_COMPLETE===
