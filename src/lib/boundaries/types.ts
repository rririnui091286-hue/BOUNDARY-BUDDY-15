export enum Severity {
  Neutral = "neutral",
  Mild = "mild",
  Severe = "severe",
}

export interface ClassificationResult {
  severity: Severity;
}

export interface ComposeBoundaryInput {
  severity: Severity;
  hasTask: boolean;
}

export interface SeverityClassifier {
  classify(input: string): ClassificationResult;
}

export interface BoundaryComposer {
  composeBoundary(input: ComposeBoundaryInput): string;
}
