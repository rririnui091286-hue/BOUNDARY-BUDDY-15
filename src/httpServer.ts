import { createServer } from "node:http";
import { URL } from "node:url";
import {
  classify,
  composeBoundary,
  enforceBoundaryCompliance,
  Severity,
} from "./lib/boundaries";

const HELP_PLACEHOLDER =
  "[HELP RESPONSE PLACEHOLDER] I understand your request and will assist accordingly.";

// ASSUMPTION: If no sequenceId is provided, each HTTP request is treated as a
// new interaction sequence, so severe requests may apply a boundary each time.
const boundaryEnforcedBySequence = new Map<string, boolean>();

function detectHasTask(input: string): boolean {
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

function toResponseSeverity(severity: Severity): "Neutral" | "Mild" | "Severe" {
  switch (severity) {
    case Severity.Severe:
      return "Severe";
    case Severity.Mild:
      return "Mild";
    default:
      return "Neutral";
  }
}

function sendJson(
  res: import("node:http").ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  res.statusCode = statusCode;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function readRequestBody(
  req: import("node:http").IncomingMessage,
): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

const server = createServer(async (req, res) => {
  const method = req.method ?? "";
  const host = req.headers.host ?? "localhost:8787";
  const requestUrl = new URL(req.url ?? "/", `http://${host}`);

  if (method !== "POST" || requestUrl.pathname !== "/respond") {
    sendJson(res, 404, { error: "not_found" });
    return;
  }

  try {
    const rawBody = await readRequestBody(req);
    const parsed = JSON.parse(rawBody) as { message?: unknown; sequenceId?: unknown };
    const message = typeof parsed.message === "string" ? parsed.message.trim() : "";

    if (message.length === 0) {
      sendJson(res, 400, { error: "message_required" });
      return;
    }

    const sequenceId =
      typeof parsed.sequenceId === "string" && parsed.sequenceId.trim().length > 0
        ? parsed.sequenceId.trim()
        : undefined;

    const severity = classify(message).severity;
    const hasTask = detectHasTask(message);
    let boundaryApplied = false;
    let responseText = HELP_PLACEHOLDER;

    if (severity === Severity.Severe) {
      let shouldApplyBoundary = true;

      if (sequenceId !== undefined) {
        const alreadyEnforced = boundaryEnforcedBySequence.get(sequenceId) === true;
        shouldApplyBoundary = !alreadyEnforced;
        if (shouldApplyBoundary) {
          boundaryEnforcedBySequence.set(sequenceId, true);
        }
      }

      if (shouldApplyBoundary) {
        boundaryApplied = true;
        const boundary = enforceBoundaryCompliance(
          composeBoundary({ severity, hasTask }),
        );
        responseText = hasTask ? `${boundary}\n\n${HELP_PLACEHOLDER}` : boundary;
      } else {
        responseText = HELP_PLACEHOLDER;
      }
    }

    sendJson(res, 200, {
      severity: toResponseSeverity(severity),
      boundaryApplied,
      responseText,
    });
  } catch (error) {
    console.error("http_server_error", error);
    sendJson(res, 400, { error: "invalid_json" });
  }
});

const port = 8787;
server.listen(port, () => {
  console.log(`Boundary HTTP server listening on http://localhost:${port}`);
});
