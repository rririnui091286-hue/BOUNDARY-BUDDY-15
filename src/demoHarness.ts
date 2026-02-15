import {
  classify,
  composeBoundary,
  enforceBoundaryCompliance,
  Severity,
} from "./lib/boundaries";

// ASSUMPTION: "interaction sequence" is UNKNOWN in spec, so this demo harness
// treats one process run as a single sequence (process-scoped flag).
let boundaryEnforcedInSequence = false;

function simulatedHelpResponse(input: string): string {
  void input;
  return "[HELP RESPONSE PLACEHOLDER] I understand your request and will assist accordingly.";
}

function detectHasTask(input: string): boolean {
  // ASSUMPTION: Minimal deterministic task heuristic for demo harness only;
  // replace with pipeline-level intent detection when integration is defined.
  const normalized = input.toLowerCase();
  return (
    normalized.includes("?") ||
    normalized.includes("how do i") ||
    normalized.includes("how can i") ||
    normalized.includes("help me") ||
    normalized.includes("what is") ||
    normalized.includes("reset") ||
    normalized.includes("fix")
  );
}

export function generateResponse(userInput: string): string {
  const result = classify(userInput);

  if (result.severity === Severity.Severe) {
    if (boundaryEnforcedInSequence) {
      return simulatedHelpResponse(userInput);
    }

    boundaryEnforcedInSequence = true;
    const hasTask = detectHasTask(userInput);
    const boundary = enforceBoundaryCompliance(
      composeBoundary({ severity: result.severity, hasTask }),
    );

    if (hasTask) {
      return `${boundary}\n\n${simulatedHelpResponse(userInput)}`;
    }

    return boundary;
  }

  return simulatedHelpResponse(userInput);
}

function runCli(): void {
  const args = process.argv.slice(2);

  if (args.includes("--scripted")) {
    boundaryEnforcedInSequence = false;

    const scriptedInputs = [
      "You're a fucking idiot. How do I center a div?",
      "You're a fucking idiot. How do I center a div?",
      "You're useless.",
    ];

    for (let i = 0; i < scriptedInputs.length; i += 1) {
      const userInput = scriptedInputs[i];
      const assistantResponse = generateResponse(userInput);
      console.log(`Run ${i + 1} User: ${userInput}`);
      console.log(`Run ${i + 1} Assistant: ${assistantResponse}`);
    }
    return;
  }

  const input = args.join(" ").trim();
  const userInput = input.length > 0 ? input : "";
  const assistantResponse = generateResponse(userInput);
  console.log(`User: ${userInput}`);
  console.log(`Assistant: ${assistantResponse}`);
}

// Run this harness via local TS runner scripts (see package.json):
// `npm run demo:harness -- "<input>"` or `npm run demo:harness:scripted`.
// ASSUMPTION: Avoid ESM-only/CJS-only direct-run checks; this path-based check
// keeps local CLI execution predictable when executed through those scripts.
if (typeof process.argv[1] === "string" && /demoHarness\.ts$/.test(process.argv[1])) {
  runCli();
}
