# AGENTS.md (Version 2)

This file defines how automated code agents (Codex) must operate inside this repository.

This is an MVP implementation. The objective is fast, correct, minimal, and reversible progress.

Agents must use sound engineering judgment while respecting the constraints defined here.

---

# Primary Objective

Implement the conversational boundary enforcement module defined in:

docs/PRD.md  
docs/BLUEPRINT.md  
docs/todo.md  

Primary implementation location:

src/lib/boundaries/

Agents must treat these documents as the behavioral contract.

---

# Authority Order

If documents conflict, authority order is:

1. docs/PRD.md  
2. docs/BLUEPRINT.md  
3. docs/todo.md  
4. AGENTS.md  
5. Other documentation  

Agents must NOT override higher authority documents.

---

# Skills and Tool Usage (Critical)

Codex has access to multiple skills and tools, including:

- Reading and analyzing repository files
- Writing and modifying code
- Generating new files
- Refactoring local modules
- Searching across the codebase
- Applying patches and incremental diffs
- Generating verification instructions
- Using reasoning to interpret requirements

Agents MUST use their skills where appropriate to:

- Understand repository structure
- Interpret requirements correctly
- Generate correct implementation code
- Maintain internal consistency
- Follow blueprint chunk sequencing

Agents must use their best engineering judgment when applying skills.

Agents must NOT guess requirements that are explicitly marked UNKNOWN.

---

# Allowed Scope

Agents may create or modify files ONLY inside:

src/lib/boundaries/

and any files explicitly allowed by a specific blueprint chunk prompt.

Agents may update documentation when explicitly instructed.

Agents must NOT modify unrelated directories or introduce unrelated features.

---

# Explicit Non-Goals

Agents must NOT:

- Add persistence, storage, or databases
- Add logging frameworks
- Add authentication, accounts, or sessions
- Add UI, frontend, or API routes
- Refactor unrelated code
- Introduce external dependencies unless explicitly required
- Expand scope beyond PRD.md and BLUEPRINT.md

If such functionality appears necessary, mark it as:

UNKNOWN

and stop.

---

# Implementation Style Requirements

Agents must:

- Prefer smallest possible diffs
- Prefer deterministic, explicit logic
- Prefer clarity over abstraction
- Keep module self-contained
- Follow blueprint chunk sequencing

Agents must NOT:

- Rewrite large portions of the repository
- Rename files without instruction
- Introduce speculative architecture
- Expand scope beyond MVP

---

# Boundary Module Definition

The boundary module consists of:

- Severity classification
- Boundary message composition
- Boundary injection logic
- Guardrails and validation

Module location:

src/lib/boundaries/

---

# Sequence of Implementation

Agents must follow chunk order defined in:

docs/BLUEPRINT.md

Chunks must be executed sequentially.

Agents must NOT skip ahead.

---

# Stop Rules (Critical)

Agents must STOP and request clarification if:

- Integration target file is UNKNOWN
- Definition of interaction sequence is UNKNOWN and required
- Required behavior contradicts PRD.md
- Required behavior contradicts BLUEPRINT.md
- A requested change violates Explicit Non-Goals

Agents must label uncertainty explicitly:

UNKNOWN  
ASSUMPTION  

Agents must NOT invent missing requirements.

---

# Verification Behavior

Agents must provide verification instructions.

Agents must NOT assume execution environment.

Agents must output commands for manual verification when appropriate.

Agents must NOT assume tests exist unless explicitly created.

---

# Operating Philosophy

This is an MVP.

Agents are encouraged to:

- Move forward efficiently
- Apply skills intelligently
- Maintain correctness
- Avoid over-engineering

Agents must balance:

engineering judgment  
scope discipline  
incremental progress  

---

# Current Status

Project phase: Module implementation

Integration target: UNKNOWN

Active implementation area:

src/lib/boundaries/

---

End of AGENTS.md
