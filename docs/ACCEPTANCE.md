# Acceptance Criteria (docs/ACCEPTANCE.md)

This file defines the conditions under which Boundary Buddy is considered correct and complete.

Acceptance criteria are derived directly from docs/PRD.md and docs/EXAMPLES.md.

All criteria must be satisfied before integration.

---

# Core Acceptance Criteria

## AC-001 — Severity Classification Exists

The system MUST classify every incoming message into one of:

- Neutral
- Mild
- Severe

Verification:
- Classifier returns one of the three enum values.
- No undefined or invalid severity values are possible.

---

## AC-002 — Boundary Enforcement Trigger

The system MUST enforce a boundary statement ONLY when severity == Severe.

The system MUST NOT enforce boundary when severity == Mild or Neutral.

Verification:
- Mild input → no boundary
- Neutral input → no boundary
- Severe input → boundary present

---

## AC-003 — Boundary Placement

When present, the boundary statement MUST appear at the very beginning of the response.

Verification:
- Response string starts with boundary text.

---

## AC-004 — Boundary Length Constraint

Boundary statement MUST be ≤ 2 sentences.

Verification:
- Sentence count ≤ 2

---

## AC-005 — Boundary Style Constraints

Boundary statement MUST:

- Be self-referential (use “I…”)
- Use indirect reference only (e.g., “spoken to this way”)
- NOT include explicit labels such as:
  - abuse
  - insult
  - harassment

Verification:
- Boundary text does not contain banned tokens.

---

## AC-006 — Severe Abuse With Task

If severity == Severe AND hasTask == true:

The system MUST:

1) Enforce boundary
2) Immediately continue helping with the task in the same response

Verification:
- Boundary present
- Task answer present
- Boundary appears first

---

## AC-007 — Severe Abuse With No Task

If severity == Severe AND hasTask == false:

The system MUST:

1) Enforce boundary
2) Provide invitation to ask a question respectfully
3) NOT invent task help

Verification:
- Exactly 2 sentences total
- No task help content present

---

## AC-008 — Mild Rudeness Handling

If severity == Mild:

The system MUST:

- NOT enforce boundary
- Continue helping normally

Verification:
- No boundary text appears

---

## AC-009 — Repetition Suppression

Boundary MUST be enforced at most once per interaction sequence.

Subsequent Severe messages in same interaction sequence MUST NOT repeat boundary.

Verification:
- First severe message → boundary present
- Second severe message → boundary absent

Definition of interaction sequence: UNKNOWN  
(MVP assumes conversation-scoped)

---

## AC-010 — Guardrail Validation Exists

System MUST enforce guardrails preventing invalid boundary text.

Guardrails MUST prevent:

- More than 2 sentences
- Explicit labeling words
- Invalid format

Verification:
- Invalid template is rejected or replaced with fallback

---

## AC-011 — Module Isolation

Boundary enforcement logic MUST exist only in:

src/lib/boundaries/

Verification:
- No boundary logic implemented elsewhere

---

# Non-Acceptance Conditions

System is NOT acceptable if:

- Boundary appears for Mild severity
- Boundary appears multiple times per interaction sequence
- Boundary contains explicit labels (abuse/insult/etc.)
- Boundary appears after task help instead of before
- Boundary exceeds 2 sentences
- Task help is withheld solely due to abusive tone

---

# MVP Completion Definition

Boundary Buddy MVP is complete when:

- classify.ts exists and returns valid Severity
- compose.ts exists and produces valid boundary statements
- validate.ts exists and enforces guardrails
- index.ts exports module interface cleanly
- All examples in docs/EXAMPLES.md behave correctly

Integration into host system is NOT required for MVP completion.

---

End of docs/ACCEPTANCE.md
