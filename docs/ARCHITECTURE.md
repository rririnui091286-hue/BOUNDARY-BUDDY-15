# Architecture (ARCHITECTURE.md)

This document defines the structural boundaries and intended placement of the boundary enforcement module.

This repository currently contains only the boundary enforcement module, not a full chat system.

---

# System Scope

This repo implements a single module:

Boundary enforcement logic for conversational assistants.

It does NOT implement:

- A chat server
- A frontend
- A database
- Authentication
- Session management

Integration target is currently UNKNOWN.

This module is designed to be integrated into an existing conversational system.

---

# Module Location

All implementation code lives in:

src/lib/boundaries/

This directory will contain:

- types.ts        — contract definitions (created)
- classify.ts     — severity classification logic (to be created)
- compose.ts      — boundary message composition logic (to be created)
- validate.ts     — guardrail validation logic (to be created)
- index.ts        — module export surface (to be created)

No code outside this directory should implement boundary logic.

---

# Execution Flow (Conceptual)

Future integration will follow this flow:

1. Incoming user message received
2. Message passed to severity classifier
3. Classifier returns severity + hasTask
4. Boundary composer generates boundary if severity == Severe
5. Boundary prepended to assistant response if needed
6. Assistant response returned

This module does NOT generate the assistant response itself.

It only modifies the output by enforcing boundary behavior.

---

# State Management

Persistence is NOT implemented.

Interaction sequence tracking will use minimal in-memory flag scoped to conversation.

Formal definition of interaction sequence: UNKNOWN

---

# Integration Contract

Host system must provide:

- Raw user message string
- Assistant response string (or generation function)

Boundary module will return:

- Modified response string

Exact integration entrypoint: UNKNOWN

---

# Design Principles

This module must remain:

- Stateless (except minimal sequence flag)
- Self-contained
- Deterministic
- Replaceable

This ensures it can be safely integrated into any conversational system.

---

# Current Status

Contracts implemented:
- types.ts

Not implemented yet:
- classify.ts
- compose.ts
- validate.ts
- index.ts
- integration wiring

---

End of ARCHITECTURE.md
