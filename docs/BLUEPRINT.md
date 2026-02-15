## A) Build Strategy (short bullets)

* Build a **thin boundary-enforcement layer** that wraps existing response generation, without changing core assistant behavior.
* Start with **hard-coded boundary templates** (brief, indirect, self-referential) to avoid scope creep.
* Implement **severity classification as a minimal heuristic** (since algorithm is UNKNOWN) behind a single interface so it can be swapped later without refactoring.
* Add a **single-turn “boundary already enforced” flag** scoped to an “interaction sequence” using the smallest reversible mechanism available (in-memory/session/local context). Sequence definition is UNKNOWN, so treat it as a local convo-level flag with explicit TODO.
* Verify each chunk with **manual scripts + golden examples** (non-TDD), then optionally add lightweight unit tests later (not required here).

---

## B) Chunked Plan (Chunk 0..6)

### Chunk 0 — Add contract surfaces (interfaces + constants)

* **Purpose**: Create stable interfaces for classification + boundary composing without wiring behavior yet.
* **Likely files touched**:

  * `src/lib/boundaries/types.*` (or equivalent)
  * `src/lib/boundaries/templates.*`
  * `src/lib/boundaries/index.*`
* **Verification step**: Build/lint/compile succeeds; no runtime behavior changes.
* **Stop condition**: Interfaces exist and are imported nowhere (yet).

---

### Chunk 1 — Implement severity classifier (minimal heuristic behind interface)

* **Purpose**: Produce `Neutral | Mild | Severe` classification via a minimal deterministic rule set.
* **Likely files touched**:

  * `src/lib/boundaries/classify.*`
  * `src/lib/boundaries/types.*`
* **Verification step**: Run a small manual script (or REPL) invoking classifier on 6–10 sample strings; confirm outputs match expected categories.
* **Stop condition**: Classifier function returns a severity enum and is not yet wired into conversation.

---

### Chunk 2 — Implement boundary message composer (brief, indirect, self-referential)

* **Purpose**: Generate boundary text meeting constraints (≤2 sentences; calm but firm; indirect; self-referential; mild emotional allowed).
* **Likely files touched**:

  * `src/lib/boundaries/compose.*`
  * `src/lib/boundaries/templates.*`
* **Verification step**: Manual invocation shows:

  * Severe+task → 1–2 sentence boundary (no labeling “abuse/insult”)
  * Severe no-task → 2 sentences (boundary + invitation)
* **Stop condition**: Composer returns strings only; no wiring.

---

### Chunk 3 — Wire boundary injection at response start for Severe (single message)

* **Purpose**: When Severe is detected, prepend boundary to assistant response.
* **Likely files touched**:

  * The main message handling pipeline (e.g., `src/chat/handleMessage.*`, `src/server/chat.*`, `app/api/chat/route.*`, etc.)
  * `src/lib/boundaries/index.*`
* **Verification step**: In the live dev environment, send:

  * Severe + task: boundary appears at start, then normal helpful answer follows
  * Mild rudeness: no boundary
* **Stop condition**: Boundary injection works for single message; no repetition logic yet.

---

### Chunk 4 — Implement “enforce once per interaction sequence” flag

* **Purpose**: Ensure boundary is enforced once, then not repeated for subsequent abusive messages.
* **Likely files touched**:

  * Conversation/session state store (whatever exists; could be request-scoped context, conversation state object, or server memory)
  * `src/lib/boundaries/index.*`
* **Verification step**: In one conversation:

  1. Send severe abuse with task → boundary appears
  2. Send severe abuse again → boundary does NOT appear; assistant still helps
* **Stop condition**: Repeat suppression works within the chosen “sequence” mechanism. Mark sequence definition as TODO/UNKNOWN explicitly.

---

### Chunk 5 — Handle “pure insult” case (no actionable task)

* **Purpose**: If Severe and no task detected, produce boundary + invitation (2 sentences) and do not attempt task help.
* **Likely files touched**:

  * Message handling pipeline where intent/task detection happens (or minimal heuristic you add)
  * `src/lib/boundaries/index.*`
* **Verification step**: Send:

  * “You’re useless.” → boundary + invitation, nothing else
  * “You’re useless. How do I reset my password?” → boundary + normal help
* **Stop condition**: Pure insult path behaves exactly as specified.

---

### Chunk 6 — Hardening: placement, sentence limits, and “no explicit labeling”

* **Purpose**: Guarantee boundary output stays within constraints even as templates evolve.
* **Likely files touched**:

  * `src/lib/boundaries/compose.*`
  * `src/lib/boundaries/templates.*`
* **Verification step**: Manual review + quick script:

  * boundary <= 2 sentences (simple sentence splitter heuristic)
  * boundary doesn’t contain banned tokens: “abuse”, “insult”, “harass*”
  * boundary always placed before task output
* **Stop condition**: Constraints are enforced by code-level guards (not just template discipline).

---

## C) Code-Gen Prompts (one per chunk, fenced)

```text
CHUNK 0 — Objective
Create the boundary enforcement module “contract surface” with types and templates, without changing runtime behavior.

Allowed files
- Create/modify only:
  - src/lib/boundaries/types.ts (or .js/.py equivalent)
  - src/lib/boundaries/templates.ts
  - src/lib/boundaries/index.ts

What NOT to change
- Do not touch any chat pipeline, API routes, UI, or existing assistant logic.
- Do not add persistence, logging, accounts, or new features.

Implementation notes
- Define severity enum: Neutral | Mild | Severe
- Define a small interface for classifier + composer (function signatures only).
- Add template strings but do not wire anything.

Verification steps
- Project builds/lints successfully.
- No behavior changes in the app.

Stop condition
- Module exists, exported, unused.
```

```text
CHUNK 1 — Objective
Implement a minimal deterministic severity classifier behind the contract interface.

Allowed files
- src/lib/boundaries/classify.ts
- src/lib/boundaries/types.ts
- src/lib/boundaries/index.ts

What NOT to change
- Do not wire into chat pipeline yet.
- Do not add ML models, external services, or training data.

Implementation notes
- Use a conservative heuristic:
  - Severe: profanity+direct insult patterns (keep list small and obvious)
  - Mild: frustrated tone markers without direct personal attack (optional)
  - Else Neutral
- Keep all heuristics isolated in classify.ts.

Verification steps
- Add a tiny local script or exported function call example in comments (no new tooling).
- Manually run in dev console/node REPL:
  - classify("You're a fucking idiot") => Severe
  - classify("This isn't working") => Mild or Neutral (choose consistent)
  - classify("How do I center a div?") => Neutral

Stop condition
- Classifier returns only the enum and is not used elsewhere.
```

```text
CHUNK 2 — Objective
Implement boundary message composer that satisfies constraints:
- self-referential
- indirect reference only
- brief (<= 2 sentences)
- calm but firm
- mild emotional expression allowed
- no explicit labeling like “abuse/insult/harassment”

Allowed files
- src/lib/boundaries/compose.ts
- src/lib/boundaries/templates.ts
- src/lib/boundaries/index.ts

What NOT to change
- Do not wire into chat pipeline.
- Do not add features like user warnings, consequences, bans, or escalation.

Implementation notes
- Provide two outputs:
  1) severe_with_task boundary (1–2 sentences)
  2) severe_no_task boundary+invitation (2 sentences)
- Keep templates simple and stable.

Verification steps
- Manually call composer with:
  - {hasTask:true} => boundary string only
  - {hasTask:false} => boundary + invitation
- Confirm no banned words appear.

Stop condition
- Composer returns strings only; no integration.
```

```text
CHUNK 3 — Objective
Wire boundary injection into the live response pipeline:
- If severity == Severe and boundary not yet enforced in sequence:
  - prepend boundary at the start of the assistant response
  - then continue with normal help

Allowed files
- src/lib/boundaries/* (existing)
- ONE chat pipeline entrypoint file where responses are constructed (e.g., app/api/chat/route.ts OR src/server/chat.ts). Choose the single most central file.

What NOT to change
- Do not refactor the chat architecture.
- Do not change existing assistant response generation logic, except to wrap it.
- Do not add storage, accounts, UI elements, or logs.

Verification steps
- In dev, send: “You're a fucking idiot. How do I center a div?”
  - Response starts with boundary statement
  - Then includes normal helpful answer
- Send: “This isn't working, try again”
  - No boundary statement
  - Normal helpful response

Stop condition
- Boundary appears only for Severe and is always at the beginning of response.
```

```text
CHUNK 4 — Objective
Implement “enforce boundary once per interaction sequence” so boundaries are not repeated in subsequent abusive messages.

Allowed files
- Chat pipeline file from Chunk 3
- src/lib/boundaries/*

What NOT to change
- Do not introduce persistence across sessions.
- Do not add escalation behavior.
- Do not add explicit labeling of abuse.

Implementation notes
- Use the smallest existing state mechanism available (conversation context object, in-memory per session, etc.).
- Add a boolean flag like: boundaryEnforcedInSequence = true
- Add TODO comment: “Interaction sequence definition is UNKNOWN; this is conversation-scoped for now.”

Verification steps
- In one conversation:
  1) Send severe abuse + task => boundary appears
  2) Send severe abuse + task again => boundary does NOT appear; help continues

Stop condition
- Repeat suppression works reliably within a conversation.
```

```text
CHUNK 5 — Objective
Handle severe abuse with no actionable task:
- Respond with boundary + invitation (2 sentences)
- Do not attempt task help

Allowed files
- Chat pipeline file from Chunk 3
- src/lib/boundaries/*

What NOT to change
- Do not add new UI.
- Do not add multi-turn policy enforcement.
- Do not add refusal based on tone.

Implementation notes
- Add minimal “hasTask” detection:
  - If existing intent detection exists, reuse it.
  - Otherwise add a minimal heuristic: presence of a question mark OR imperative request phrase.
  - Keep heuristic isolated and clearly labeled as ASSUMPTION if needed.

Verification steps
- Send: “You’re useless.”
  - Response is exactly boundary + invitation (no extra help text)
- Send: “You’re useless. How do I reset my password?”
  - Boundary at beginning + normal help continues

Stop condition
- Pure insult path is correct and doesn’t accidentally include task help.
```

```text
CHUNK 6 — Objective
Add guardrails to ensure boundary output always complies:
- <= 2 sentences
- no explicit labeling words
- always placed before task help

Allowed files
- src/lib/boundaries/compose.ts
- src/lib/boundaries/templates.ts
- (Optionally) src/lib/boundaries/validate.ts

What NOT to change
- Do not modify chat pipeline logic except to call validation if needed.
- Do not add new behaviors (warnings, bans, etc.).

Implementation notes
- Add a simple validator:
  - sentence count heuristic (split on . ! ? and count non-empty)
  - banned substring check: “abuse”, “insult”, “harass”
  - if validation fails, fall back to a safe minimal boundary template (ASSUMPTION)

Verification steps
- Run a quick manual script invoking composer/validator to confirm:
  - outputs <= 2 sentences
  - outputs contain none of the banned words
- Confirm severe+task still shows boundary first then help.

Stop condition
- Compliance is enforced by code, not just template discipline.
```

===BLUEPRINT_NON_TDD_COMPLETE===
