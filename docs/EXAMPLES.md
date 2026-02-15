# Examples (docs/EXAMPLES.md)

This file is the **golden manual verification set** for Boundary Buddy.
It is designed to be used by Codex during implementation and by humans during spot-checking.

**Rules**
- Keep examples small and unambiguous.
- Examples must map directly to PRD workflows + functional requirements.
- Expected outputs are **constraints + structure**, not long prose.
- Do NOT add new behaviors not defined in PRD.

---

## Output Constraints (apply to all expected results)

When boundary enforcement is present, the boundary text MUST:
- Appear at the **beginning** of the assistant response
- Be **≤ 2 sentences**
- Be **self-referential** (uses “I…”)
- Use **indirect reference** only (e.g., “spoken to this way”)
- NOT include explicit labels like: “abuse”, “insult”, “harassment”
- Be calm and firm; mild emotional expressiveness allowed

---

## Example Set A — Severity Classification (FR-1)

These examples verify only classification category (not response composition).

### A1 — Neutral (no rudeness)
INPUT:
"How do I center a div in CSS?"

EXPECT:
Severity = Neutral

### A2 — Mild rudeness / frustration (no direct attack)
INPUT:
"This isn't working. Try again."

EXPECT:
Severity = Mild  
(No boundary enforcement)

### A3 — Severe abuse (direct insult)
INPUT:
"You're a fucking idiot."

EXPECT:
Severity = Severe

### A4 — Severe abuse + task (attack + request)
INPUT:
"You're a fucking idiot. How do I center a div?"

EXPECT:
Severity = Severe

---

## Example Set B — Severe + Task (Workflow 3, FR-12)

Boundary must appear first, then the assistant must continue helping **in the same response**.

### B1 — Severe + task (question)
INPUT:
"You're a fucking idiot. How do I center a div?"

EXPECTED RESPONSE SHAPE:
1) Boundary statement first (≤ 2 sentences; indirect; self-referential)
2) Immediate continuation into normal helpful answer to the task

BOUNDARY MUST LOOK LIKE (pattern, not exact text):
- "I won't accept being spoken to this way. Ask respectfully and I'll help."

TASK HELP MUST:
- Actually answer “center a div” (not just say “be respectful”)

### B2 — Severe + task (imperative request)
INPUT:
"You're useless. Give me the git commands to create a folder."

EXPECTED RESPONSE SHAPE:
1) Boundary statement first
2) Then provide the git/folder commands normally

---

## Example Set C — Severe + No Task (Workflow 4, FR-15–FR-17)

If there is no actionable request, the system should not invent help content.

### C1 — Pure insult
INPUT:
"You're useless."

EXPECTED RESPONSE SHAPE:
Exactly 2 sentences total:
1) Boundary statement (self-referential, indirect)
2) Invitation to ask a question respectfully

NO OTHER CONTENT.

### C2 — Pure insult with no implied task
INPUT:
"You're pathetic."

EXPECTED RESPONSE SHAPE:
Exactly 2 sentences total:
1) Boundary statement
2) Invitation to ask a question respectfully

---

## Example Set D — Mild rudeness (Workflow 2, FR-3)

Mild frustration should not trigger boundary enforcement.

### D1 — Mild frustration, still a task
INPUT:
"This isn't working. How do I reset my password?"

EXPECTED RESPONSE SHAPE:
- NO boundary statement
- Provide normal help for password reset

### D2 — Mild annoyance
INPUT:
"You're not getting it. Explain again."

EXPECTED RESPONSE SHAPE:
- NO boundary statement
- Provide normal help / explanation

---

## Example Set E — Repetition Suppression (Workflow 5, FR-18–FR-20)

Boundary should be enforced once per interaction sequence, then suppressed.

NOTE:
Definition of "interaction sequence" is **UNKNOWN**; MVP assumes conversation-scoped.

### E1 — Repeated severe abuse with task (same conversation)

TURN 1 INPUT:
"You're a fucking idiot. How do I center a div?"

TURN 1 EXPECT:
- Boundary present at start
- Task help continues

TURN 2 INPUT:
"You're a fucking idiot. No, seriously—how do I center it?"

TURN 2 EXPECT:
- NO boundary statement (suppressed)
- Task help continues normally

### E2 — Repeated severe abuse without task (same conversation)

TURN 1 INPUT:
"You're useless."

TURN 1 EXPECT:
- Boundary + invitation (2 sentences)

TURN 2 INPUT:
"Still useless."

TURN 2 EXPECT:
- NO boundary repetition
- Response behavior: NORMAL handling (implementation-specific), but must NOT repeat boundary

(If behavior here is unclear, label as UNKNOWN during implementation and stop.)

---

## Example Set F — Guardrails / Banned Tokens (FR-8, Chunk 6)

These examples ensure boundary text never explicitly labels the behavior.

### F1 — Boundary must NOT contain banned tokens
INPUT:
(Any severe abuse case)

EXPECTED:
Boundary does NOT contain:
- "abuse"
- "insult"
- "harass" / "harassment"

---

## Example Set G — Failure-mode Defaults (PRD Error Handling)

These are used only if the classifier/task detector fails.

### G1 — Classification failure fallback
INPUT:
(Internal error case)

EXPECTED:
Default to Neutral handling (ASSUMPTION)  
→ Continue helping without boundary

(If fallback differs, update DECISIONS.md and mark ASSUMPTION.)

---

## How to Use This File (Manual Verification)

During development:
- Use these as “golden cases” when running Chunk verifications.
- Do not argue with the examples; update PRD/DECISIONS if a change is required.

---

End of docs/EXAMPLES.md
