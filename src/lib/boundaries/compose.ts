import { ComposeBoundaryInput, Severity } from "./types";
import {
  NO_TASK_BOUNDARY,
  NO_TASK_INVITATION,
  SAFE_FALLBACK_BOUNDARY,
  TASK_BOUNDARY,
} from "./templates";
import { validateBoundaryOutput } from "./validate";

export function composeBoundary(input: ComposeBoundaryInput): string {
  if (input.severity !== Severity.Severe) {
    // ASSUMPTION: Chunk 2 only defines severe-output composition; non-severe
    // inputs return no boundary text because enforcement is severe-only in PRD.
    return "";
  }

  const boundary = input.hasTask
    ? TASK_BOUNDARY
    : `${NO_TASK_BOUNDARY} ${NO_TASK_INVITATION}`;
  const validation = validateBoundaryOutput(boundary);

  if (!validation.ok) {
    return SAFE_FALLBACK_BOUNDARY;
  }

  return boundary;
}
