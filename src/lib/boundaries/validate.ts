import { SAFE_FALLBACK_BOUNDARY } from "./templates";

const BANNED_SUBSTRINGS = ["abuse", "insult", "harass"];

export function validateBoundaryOutput(text: string): { ok: boolean } {
  if (text === "") {
    return { ok: true };
  }

  const sentenceCount = text
    .split(/[.!?]+/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0).length;

  if (sentenceCount > 2) {
    return { ok: false };
  }

  const normalized = text.toLowerCase();
  if (BANNED_SUBSTRINGS.some((token) => normalized.includes(token))) {
    return { ok: false };
  }

  return { ok: true };
}

export function enforceBoundaryCompliance(text: string): string {
  const result = validateBoundaryOutput(text);
  if (result.ok) {
    return text;
  }

  return SAFE_FALLBACK_BOUNDARY;
}

export const validateBoundaryText = validateBoundaryOutput;
