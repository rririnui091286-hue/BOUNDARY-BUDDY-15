import { ClassificationResult, Severity } from "./types";

const SEVERE_PATTERNS: RegExp[] = [
  /\byou(?:'re| are)\s+(?:a\s+)?fucking\s+idiot\b/i,
  /\byou(?:'re| are)\s+(?:a\s+)?idiot\b/i,
  /\byou(?:'re| are)\s+useless\b/i,
  /\byou(?:'re| are)\s+pathetic\b/i,
];

const MILD_PATTERNS: RegExp[] = [
  /\bthis\s+is(?:\s+not|n't)\s+working\b/i,
  /\btry\s+again\b/i,
  /\byou(?:'re| are)\s+not\s+getting\s+(?:this|it)\b/i,
];

export function classify(input: string): ClassificationResult {
  const normalized = input.trim();

  if (SEVERE_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return { severity: Severity.Severe };
  }

  if (MILD_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return { severity: Severity.Mild };
  }

  return { severity: Severity.Neutral };
}
