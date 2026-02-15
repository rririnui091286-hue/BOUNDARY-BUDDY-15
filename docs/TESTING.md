````md
# Testing / Verification (docs/TESTING.md)

This repo is an MVP module build.
Testing is primarily **manual + deterministic spot checks** using the golden cases in `docs/EXAMPLES.md`.

Goal: verify that the boundary module meets `docs/PRD.md` and `docs/ACCEPTANCE.md` without requiring a full chat application.

---

## 1) What “Testing” Means Here

We verify three things:

1) **Classification correctness**
- Neutral vs Mild vs Severe

2) **Boundary composition correctness**
- Boundary text constraints (≤ 2 sentences, self-referential, indirect, no banned tokens)

3) **Behavioral routing correctness**
- Severe+task => boundary + task help
- Severe+no-task => boundary + invitation only
- Repetition suppression => boundary shown once per interaction sequence

---

## 2) Primary Verification Source

Use these as the golden truth set:

- `docs/EXAMPLES.md` (golden cases)
- `docs/ACCEPTANCE.md` (what “done” means)
- `docs/DECISIONS.md` (UNKNOWN/ASSUMPTION tracking)

If any test outcome contradicts these documents, stop and record in `docs/DECISIONS.md`.

---

## 3) Quick Repo Sanity Checks (Ops)

Run from repo root:

```bash
pwd
ls
git status
````

Expected:

* You are inside `~/projects/boundary-buddy`
* `docs/` and `src/lib/boundaries/` exist
* `git status` shows expected modified files only

---

## 4) Module-Level Verification (No host app required)

### 4.1 Minimal manual “harness” requirement

To test without a chat pipeline, you need a small way to call the module functions.
This can be done via:

* a tiny script in `scripts/` (DEFERRED until module functions exist), or
* direct Node/TS execution (DEFERRED until tooling exists), or
* temporary inline calls during development (acceptable for MVP)

**Status:** harness mechanism is currently UNKNOWN until the module is implemented and the repo’s runtime/tooling is chosen.

---

## 5) Chunk-Level Verification Checklist (aligned to BLUEPRINT)

### Chunk 0 — Contract surfaces

Verify:

* `src/lib/boundaries/types.ts` exists
* Exports compile (no broken imports)

Manual check:

* Open file in VS Code, ensure exports look correct

Stop condition:

* No runtime wiring yet

---

### Chunk 1 — Classifier exists

Verify:

* `classify.ts` returns one of: Neutral | Mild | Severe
* Basic inputs from Example Set A classify correctly

Golden checks (from `docs/EXAMPLES.md`):

* A1 => Neutral
* A2 => Mild
* A3 => Severe
* A4 => Severe

Stop condition:

* Classifier isolated behind interface; not wired into any host pipeline

---

### Chunk 2 — Composer exists

Verify:

* Severe+task boundary output is valid
* Severe+no-task boundary+invitation output is valid

Constraints to verify:

* ≤ 2 sentences
* starts with “I…”
* indirect reference only
* no banned tokens: abuse / insult / harass*

Golden checks:

* B1 boundary pattern valid
* C1 exactly 2 sentences (boundary + invitation)

Stop condition:

* Composer returns string only; no wiring

---

### Chunk 3 — Boundary injection (if/when host wiring exists)

Verify:

* For Severe+task, boundary appears at start AND task help continues
* For Mild, no boundary

Golden checks:

* B1: boundary first, then task help
* D1/D2: no boundary

Stop condition:

* Boundary injection works for a single message

---

### Chunk 4 — Repetition suppression

Verify:

* Boundary enforced once per interaction sequence
* Subsequent Severe messages do not repeat boundary

Golden checks:

* E1 Turn 1 boundary present
* E1 Turn 2 boundary absent

Stop condition:

* Suppression works under the chosen minimal sequence flag

---

### Chunk 5 — Pure insult path

Verify:

* Severe+no-task responds with exactly 2 sentences:

  1. boundary
  2. invitation
* No extra help text

Golden checks:

* C1/C2 match exactly

Stop condition:

* Pure insult behavior is stable and minimal

---

### Chunk 6 — Guardrails

Verify:

* Boundary output is always compliant even if templates drift
* If invalid output occurs, it is corrected via validation/fallback

Golden checks:

* F1 banned token exclusion enforced
* Sentence limit enforced

Stop condition:

* Compliance enforced by code-level checks, not human discipline

---

## 6) Test Execution Notes (MVP)

* Do not overbuild a test framework early.
* Prefer quick spot checks against `docs/EXAMPLES.md`.
* If you add a harness script, keep it minimal and deterministic.
* If test behavior changes require new requirements, update PRD/DECISIONS first.

---

## 7) “Failure Mode” Handling During Testing

If something fails:

1. Confirm whether requirement is DECIDED vs UNKNOWN
2. If UNKNOWN, record assumption in `docs/DECISIONS.md`
3. If DECIDED, fix implementation to match PRD
4. Re-run golden example checks

---

## 8) Definition of “Test Pass” for MVP

MVP test pass is achieved when:

* All examples in `docs/EXAMPLES.md` behave as expected
* All constraints in `docs/ACCEPTANCE.md` are satisfied
* No new features were introduced beyond scope
* UNKNOWN/ASSUMPTION items are recorded in `docs/DECISIONS.md`

---

End of docs/TESTING.md

```
::contentReference[oaicite:0]{index=0}
```
