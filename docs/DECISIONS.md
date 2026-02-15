# Decisions (DECISIONS.md)

This document records decisions, assumptions, and open questions for Boundary Buddy.
Its job is to prevent re-litigating choices, reduce ambiguity for agents, and make “UNKNOWN” explicit.

**Rules**
- If something is not decided, label it **UNKNOWN** (not implied).
- If we are proceeding without a decision, label it **ASSUMPTION** and state the risk.
- If it is explicitly postponed, label it **DEFERRED** and state what would trigger revisiting it.
- Keep entries short and dated. Link to PRD/BLUEPRINT sections where relevant.

---

## Current State Snapshot (as of 2026-02-15)

**Repo purpose**
- Build an MVP boundary-enforcement module per `docs/PRD.md` and `docs/BLUEPRINT.md`.

**Implemented**
- Documentation spine present (PRD/BLUEPRINT/todo + scaffold files).
- Contract surface started: `src/lib/boundaries/types.ts`.

**Not implemented yet**
- Classifier logic, composer logic, validator, repetition suppression, or integration wiring.

---

## Canonical Sources and Authority

**DEC-001 — Source of truth order**
- **Decision:** If documents conflict, precedence is:
  1) `docs/PRD.md`
  2) `docs/BLUEPRINT.md`
  3) `docs/todo.md`
  4) `AGENTS.md`
  5) Everything else
- **Rationale:** Keeps behavior contract stable; prevents drift from checklists or agent preferences.
- **Status:** DECIDED

**DEC-002 — MVP scope boundaries**
- **Decision:** Implement only what is specified; do not add persistence, accounts, UI, or external services.
- **Rationale:** Prevent scope explosion; preserve fast iteration.
- **Status:** DECIDED

---

## Key Behavioral Decisions (from interview/spec)

**DEC-003 — Severity categories**
- **Decision:** Use exactly: `Neutral`, `Mild`, `Severe`.
- **Rationale:** Matches PRD requirements; keeps classification simple.
- **Status:** DECIDED

**DEC-004 — Trigger for boundary enforcement**
- **Decision:** Enforce boundary **ONLY** for `Severe`.
- **Rationale:** Avoid tone-policing; matches PRD FR-2/FR-3.
- **Status:** DECIDED

**DEC-005 — Mild rudeness handling**
- **Decision:** For `Mild`, skip boundary enforcement; respond normally/helpfully.
- **Rationale:** De-escalation through composure; PRD Workflow 2.
- **Status:** DECIDED

**DEC-006 — Boundary placement**
- **Decision:** Boundary statement appears **at the very beginning** of the response.
- **Rationale:** Establishes frame immediately; PRD FR-5.
- **Status:** DECIDED

**DEC-007 — Boundary length**
- **Decision:** Boundary must be **≤ 2 sentences**.
- **Rationale:** Minimal disruption; PRD FR-6.
- **Status:** DECIDED

**DEC-008 — Boundary wording style**
- **Decision:** Boundary must be:
  - Self-referential (“I…”)
  - Indirect reference (“spoken to this way”), not explicit labels (“abuse/insult/harassment”)
- **Rationale:** Matches PRD FR-7/FR-8 and non-goals.
- **Status:** DECIDED

**DEC-009 — Emotional intensity**
- **Decision:** Calm, firm tone; mild emotional expressiveness allowed; no escalatory language.
- **Rationale:** De-escalation goal; PRD FR-9–FR-11.
- **Status:** DECIDED

**DEC-010 — Severe + task behavior**
- **Decision:** Enforce boundary and **continue helping with the task in the same response**.
- **Rationale:** Help isn’t withheld as punishment; PRD Workflow 3 / FR-12–FR-14.
- **Status:** DECIDED

**DEC-011 — Severe + no task behavior**
- **Decision:** Respond with:
  1) Boundary (1 sentence)
  2) Invitation to ask a question respectfully (1 sentence)
  No task help attempted.
- **Rationale:** Provides path forward; PRD Workflow 4 / FR-15–FR-17.
- **Status:** DECIDED

**DEC-012 — Repetition behavior**
- **Decision:** Enforce boundary **once per interaction sequence**, then do not repeat in later abusive messages.
- **Rationale:** Avoid loops/escalation; PRD Workflow 5 / FR-18–FR-20.
- **Status:** DECIDED

---

## Implementation Decisions (MVP engineering choices)

**DEC-013 — Classification implementation**
- **Decision:** Classification algorithm is **UNKNOWN** in PRD; implement a **minimal deterministic heuristic** behind a single interface so it can be swapped later.
- **Rationale:** Fast MVP; preserves replaceability.
- **Status:** ASSUMPTION (until PRD specifies algorithm)
- **Risk:** False positives/negatives in severity; may require tuning.

**DEC-014 — Task detection**
- **Decision:** Task detection method is **UNKNOWN**; implement a minimal heuristic (e.g., question mark or obvious request phrasing) behind an interface.
- **Rationale:** Needed for Workflow 3 vs 4 behavior.
- **Status:** ASSUMPTION
- **Risk:** Misclassifying “task present” vs “no task” changes response type.

**DEC-015 — Interaction sequence definition**
- **Decision:** “Interaction sequence” definition is **UNKNOWN**; treat as **conversation-scoped** for MVP using the smallest available state flag.
- **Rationale:** Matches blueprint; avoids persistence.
- **Status:** ASSUMPTION
- **Risk:** Without a formal sequence definition, boundary suppression may feel inconsistent.

**DEC-016 — Persistence / history**
- **Decision:** No storage or cross-session tracking.
- **Rationale:** PRD non-goal; MVP.
- **Status:** DECIDED

**DEC-017 — Integration target**
- **Decision:** Integration target file/entrypoint is **UNKNOWN** until this module is plugged into a specific host chat pipeline.
- **Rationale:** This repo currently contains only the module.
- **Status:** UNKNOWN
- **Impact:** Chunk 3–5 wiring cannot be finalized without a host integration point.

**DEC-018 — Validation guardrails**
- **Decision:** Add code-level checks for:
  - ≤ 2 sentences
  - banned token exclusion (“abuse”, “insult”, “harass”)
  Provide a safe fallback boundary if validation fails.
- **Rationale:** Prevent drift as templates evolve; PRD Chunk 6.
- **Status:** ASSUMPTION (fallback wording specifics not specified)
- **Risk:** Fallback content may need product review.

---

## Error Handling Decisions

**DEC-019 — Classification failure**
- **Decision:** Behavior is **UNKNOWN**; default to `Neutral` handling (continue helping normally).
- **Rationale:** Fail-open toward helpfulness; matches de-escalation goal.
- **Status:** ASSUMPTION
- **Risk:** Severe content might slip through without boundary enforcement.

**DEC-020 — Empty / non-language input**
- **Decision:** **UNKNOWN**.
- **Status:** UNKNOWN
- **Proposed trigger to decide:** When integration into a real chat pipeline occurs and we observe real inputs.

**DEC-021 — Harmful request mixed with abuse**
- **Decision:** Safety refusal rules are handled by a separate system; boundary behavior still applies when appropriate.
- **Rationale:** PRD notes separation.
- **Status:** DECIDED (boundary layer remains tone-only; safety layer governs content refusal)

---

## HTTP Seam Clarifications (MVP, scoped)

These decisions apply to the local HTTP seam implemented in `src/httpServer.ts`.
They do not define production chat-pipeline integration, which remains UNKNOWN.

**DEC-022 — Interaction sequence (HTTP seam)**
- **Decision:** Interaction sequence is keyed by `sequenceId` when it is a valid normalized ID (`trimmed`, length `1..64`, regex `^[A-Za-z0-9_-]+$`).
- **Decision:** Missing/invalid `sequenceId` is treated as request-scoped (new sequence each request).
- **Decision:** Suppression state is in-memory only with capped FIFO eviction via `maxSequences`.
- **Status:** DECIDED (HTTP seam scope)

**DEC-023 — Classification failure behavior (HTTP seam)**
- **Decision:** If classification throws, server falls back to `Neutral` severity and returns normal help text.
- **Rationale:** Preserve deterministic availability and avoid 5xx for valid payloads.
- **Status:** DECIDED (HTTP seam scope)

**DEC-024 — Empty / non-language input handling (HTTP seam)**
- **Decision:** Empty/whitespace-only `message` returns `400 { "error": "message_required" }`.
- **Decision:** Non-language symbol-only input is treated as `Neutral` with help-only response.
- **Status:** DECIDED (HTTP seam scope)

**DEC-025 — Persistence/logging/memory requirements (HTTP seam)**
- **Decision:** No persistence and no abuse-history storage.
- **Decision:** No new logging framework; behavior remains minimal.
- **Decision:** Memory for suppression is bounded by `maxSequences`.
- **Status:** DECIDED (HTTP seam scope)

**DEC-026 — Internationalization requirements (HTTP seam)**
- **Decision:** Classifier and boundary templates are English-first for MVP.
- **Decision:** Inputs not matched by the English heuristic safely default to `Neutral` behavior.
- **Status:** DECIDED (HTTP seam scope)

---

## Deferred Items

**DEF-001 — Internationalization**
- **Decision:** DEFERRED.
- **Trigger to revisit:** When the host system supports non-English locales or multilingual inputs.

**DEF-002 — Multi-user isolation / sessions**
- **Decision:** DEFERRED.
- **Trigger to revisit:** When this module is integrated into a multi-tenant environment.

**DEF-003 — Logging / analytics**
- **Decision:** DEFERRED.
- **Trigger to revisit:** When product needs measurement of abuse frequency or boundary effectiveness.

**DEF-004 — Example library expansion**
- **Decision:** DEFERRED.
- **Trigger to revisit:** After first tuning pass on classifier/task detection.

---

## Open Questions (Must Not Be Invented)

**OQ-001 — Integration target entrypoint**
- **Status:** UNKNOWN

**OQ-002 — Formal definition of “interaction sequence”**
- **Status:** UNKNOWN

**OQ-003 — Final severity classification algorithm**
- **Status:** UNKNOWN

**OQ-004 — Task detection definition**
- **Status:** UNKNOWN

**OQ-005 — Empty/non-language input handling**
- **Status:** UNKNOWN

---

## Next Decision to Make (when ready)

**ND-001 — Identify the host environment**
- Which chat pipeline will this module integrate into (Node, Next.js API route, CLI harness, etc.)?
- This decision gates Chunk 3–5 wiring.

---
End of DECISIONS.md
