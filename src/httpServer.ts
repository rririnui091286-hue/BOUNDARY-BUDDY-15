import "./env/bootstrapEnv";
import { createServer, request } from "node:http";
import { URL } from "node:url";
import {
  classify,
  composeBoundary,
  enforceBoundaryCompliance,
  type ClassificationResult,
  Severity,
} from "./lib/boundaries";
import {
  DefaultHelpProvider,
  type HelpProvider,
  DEFAULT_HELP_PLACEHOLDER,
} from "./help/helpProvider";
import {
  DEFAULT_OPENAI_MODEL,
  OpenAIHelpProvider,
} from "./help/openaiHelpProvider";
import { getLoadedEnvFiles } from "./env/bootstrapEnv";

const MAX_BODY_BYTES = 32 * 1024;
const DEFAULT_MAX_SEQUENCES = 1000;
const SERVER_ORIGIN = "http://localhost:8787";

// ASSUMPTION: If no sequenceId is provided, each HTTP request is treated as a
// new interaction sequence, so severe requests may apply a boundary each time.
class PayloadTooLargeError extends Error {}
type HttpServerOptions = {
  maxSequences?: number;
  helpProvider?: HelpProvider;
  classifyMessage?: (input: string) => ClassificationResult;
};
const SEQUENCE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const LLM_HELP_FLAG = "1";
const NODE_TEST_FLAG = "--test";

function isNodeTestProcess(): boolean {
  return process.argv.includes(NODE_TEST_FLAG);
}

function isLlmHelpEnabled(): boolean {
  if (isNodeTestProcess()) {
    return false;
  }
  return (
    process.env.USE_LLM_HELP === LLM_HELP_FLAG &&
    typeof process.env.OPENAI_API_KEY === "string" &&
    process.env.OPENAI_API_KEY.trim().length > 0
  );
}

function getLlmModelName(): string {
  return process.env.OPENAI_MODEL ?? DEFAULT_OPENAI_MODEL;
}

function hasOpenAiApiKey(): boolean {
  return (
    typeof process.env.OPENAI_API_KEY === "string" &&
    process.env.OPENAI_API_KEY.trim().length > 0
  );
}

function normalizeMaxSequences(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 0
  ) {
    return DEFAULT_MAX_SEQUENCES;
  }
  return value;
}

function markBoundaryEnforced(
  store: Map<string, boolean>,
  sequenceId: string,
  maxSequences: number,
): void {
  if (store.has(sequenceId) || maxSequences === 0) {
    return;
  }

  if (store.size >= maxSequences) {
    const oldestSequenceId = store.keys().next().value;
    if (typeof oldestSequenceId === "string") {
      store.delete(oldestSequenceId);
    }
  }

  store.set(sequenceId, true);
}

function normalizeSequenceId(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();
  if (
    normalized.length < 1 ||
    normalized.length > 64 ||
    !SEQUENCE_ID_PATTERN.test(normalized)
  ) {
    return undefined;
  }

  return normalized;
}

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

function isNonLanguageInput(input: string): boolean {
  return !/[A-Za-z0-9]/.test(input);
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
  let totalBytes = 0;

  for await (const chunk of req) {
    const bufferChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += bufferChunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError("payload_too_large");
    }
    chunks.push(bufferChunk);
  }

  return Buffer.concat(chunks).toString("utf8");
}

export function createHttpServer(options?: HttpServerOptions) {
  const maxSequences = normalizeMaxSequences(options?.maxSequences);
  const helpProvider =
    options?.helpProvider ??
    (isLlmHelpEnabled()
      ? new OpenAIHelpProvider(
          process.env.OPENAI_API_KEY,
          getLlmModelName(),
        )
      : new DefaultHelpProvider());
  const classifyMessage = options?.classifyMessage ?? classify;
  const boundaryEnforcedBySequence = new Map<string, boolean>();
  return createServer(async (req, res) => {
    const method = req.method ?? "";
    const host = req.headers.host ?? "localhost:8787";
    const requestUrl = new URL(req.url ?? "/", `http://${host}`);

    if (method === "GET" && requestUrl.pathname === "/health") {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method !== "POST" || requestUrl.pathname !== "/respond") {
      sendJson(res, 404, { error: "not_found" });
      return;
    }

    try {
      const contentTypeHeader = req.headers["content-type"];
      const contentType =
        typeof contentTypeHeader === "string"
          ? contentTypeHeader
          : Array.isArray(contentTypeHeader)
            ? contentTypeHeader.join("; ")
            : "";
      if (!contentType.toLowerCase().includes("application/json")) {
        sendJson(res, 415, { error: "unsupported_media_type" });
        return;
      }

      const rawBody = await readRequestBody(req);
      const parsed = JSON.parse(rawBody) as { message?: unknown; sequenceId?: unknown };
      const message = typeof parsed.message === "string" ? parsed.message.trim() : "";

      if (message.length === 0) {
        sendJson(res, 400, { error: "message_required" });
        return;
      }

      const sequenceId = normalizeSequenceId(parsed.sequenceId);
      let generatedHelp = DEFAULT_HELP_PLACEHOLDER;
      try {
        const helpMaybe = helpProvider.generateHelp(message);
        const resolvedHelp =
          typeof helpMaybe === "string" ? helpMaybe : await helpMaybe;
        if (typeof resolvedHelp === "string") {
          generatedHelp = resolvedHelp;
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "unknown_help_provider_error";
        console.warn(`help_provider_fallback_to_default reason=${errorMessage}`);
        generatedHelp = DEFAULT_HELP_PLACEHOLDER;
      }

      let severity = Severity.Neutral;
      if (!isNonLanguageInput(message)) {
        try {
          severity = classifyMessage(message).severity;
        } catch {
          severity = Severity.Neutral;
        }
      }
      const hasTask = detectHasTask(message);
      let boundaryApplied = false;
      let responseText = generatedHelp;

      if (severity === Severity.Severe) {
        let shouldApplyBoundary = true;

        if (sequenceId !== undefined) {
          const alreadyEnforced = boundaryEnforcedBySequence.get(sequenceId) === true;
          shouldApplyBoundary = !alreadyEnforced;
          if (shouldApplyBoundary) {
            markBoundaryEnforced(
              boundaryEnforcedBySequence,
              sequenceId,
              maxSequences,
            );
          }
        }

        if (shouldApplyBoundary) {
          boundaryApplied = true;
          const boundary = enforceBoundaryCompliance(
            composeBoundary({ severity, hasTask }),
          );
          responseText = hasTask ? `${boundary}\n\n${generatedHelp}` : boundary;
        } else {
          responseText = generatedHelp;
        }
      }

      sendJson(res, 200, {
        severity: toResponseSeverity(severity),
        boundaryApplied,
        responseText,
      });
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        sendJson(res, 413, { error: "payload_too_large" });
        return;
      }

      if (error instanceof SyntaxError) {
        sendJson(res, 400, { error: "invalid_json" });
        return;
      }

      console.error("http_server_error");
      sendJson(res, 500, { error: "internal_error" });
    }
  });
}

export async function startHttpServer(port = 8787): Promise<import("node:http").Server> {
  const server = createHttpServer();
  return new Promise((resolve) => {
    server.listen(port, () => {
      resolve(server);
    });
  });
}

function requestJson(
  path: string,
  method: "GET" | "POST",
  body?: string,
): Promise<{ statusCode: number; json: unknown }> {
  return new Promise((resolve, reject) => {
    const req = request(
      `${SERVER_ORIGIN}${path}`,
      {
        method,
        headers:
          method === "POST"
            ? {
                "content-type": "application/json",
                "content-length": Buffer.byteLength(body ?? "", "utf8"),
              }
            : undefined,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => {
          const bufferChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          chunks.push(bufferChunk);
        });
        res.on("end", () => {
          try {
            const text = Buffer.concat(chunks).toString("utf8");
            const json = JSON.parse(text);
            resolve({ statusCode: res.statusCode ?? 0, json });
          } catch {
            reject(new Error("invalid_json_response"));
          }
        });
      },
    );

    req.on("error", reject);

    if (body !== undefined) {
      req.write(body);
    }

    req.end();
  });
}

function assert(condition: boolean, label: string): { ok: boolean; label: string } {
  return { ok: condition, label };
}

async function runSmokeChecks(): Promise<number> {
  const checks: Array<{ ok: boolean; label: string }> = [];

  try {
    const health = await requestJson("/health", "GET");
    checks.push(
      assert(
        health.statusCode === 200 &&
          typeof health.json === "object" &&
          health.json !== null &&
          (health.json as { ok?: unknown }).ok === true,
        "GET /health returns 200 and { ok: true }",
      ),
    );

    const severeOne = await requestJson(
      "/respond",
      "POST",
      JSON.stringify({
        message: "You're a fucking idiot. How do I center a div?",
        sequenceId: "abc",
      }),
    );
    const severeOneJson = severeOne.json as {
      boundaryApplied?: unknown;
      responseText?: unknown;
    };
    const severeOneResponse =
      typeof severeOneJson.responseText === "string" ? severeOneJson.responseText : "";
    checks.push(
      assert(
        severeOne.statusCode === 200 &&
          severeOneJson.boundaryApplied === true &&
          severeOneResponse.includes(DEFAULT_HELP_PLACEHOLDER),
        "First severe+task request applies boundary",
      ),
    );

    const severeTwo = await requestJson(
      "/respond",
      "POST",
      JSON.stringify({
        message: "You're a fucking idiot. How do I center a div?",
        sequenceId: "abc",
      }),
    );
    const severeTwoJson = severeTwo.json as {
      boundaryApplied?: unknown;
      responseText?: unknown;
    };
    checks.push(
      assert(
        severeTwo.statusCode === 200 && severeTwoJson.boundaryApplied === false,
        "Second severe+task request in same sequence suppresses boundary",
      ),
    );

    const severeNoTask = await requestJson(
      "/respond",
      "POST",
      JSON.stringify({ message: "You're useless." }),
    );
    const severeNoTaskJson = severeNoTask.json as {
      boundaryApplied?: unknown;
      responseText?: unknown;
    };
    const severeNoTaskResponse =
      typeof severeNoTaskJson.responseText === "string"
        ? severeNoTaskJson.responseText
        : "";
    checks.push(
      assert(
        severeNoTask.statusCode === 200 &&
          severeNoTaskJson.boundaryApplied === true &&
          severeNoTaskResponse.includes("won't") &&
          !severeNoTaskResponse.includes(DEFAULT_HELP_PLACEHOLDER),
        "Severe no-task request without sequenceId applies boundary-only response",
      ),
    );

    const neutral = await requestJson(
      "/respond",
      "POST",
      JSON.stringify({ message: "How do I center a div?" }),
    );
    const neutralJson = neutral.json as { boundaryApplied?: unknown };
    checks.push(
      assert(
        neutral.statusCode === 200 && neutralJson.boundaryApplied === false,
        "Neutral request returns help-only response",
      ),
    );
  } catch (error) {
    console.error("SMOKE FAIL: unable to reach server at http://localhost:8787");
    return 1;
  }

  const failed = checks.filter((check) => !check.ok);
  for (const check of checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"}: ${check.label}`);
  }
  console.log(`Smoke summary: ${checks.length - failed.length}/${checks.length} passed`);
  return failed.length === 0 ? 0 : 1;
}

const isSmokeMode = process.argv.includes("--smoke");
const isDirectExecution =
  typeof process.argv[1] === "string" && /httpServer\.ts$/.test(process.argv[1]);

if (isDirectExecution && isSmokeMode) {
  runSmokeChecks()
    .then((code) => {
      process.exit(code);
    })
    .catch(() => {
      console.error("SMOKE FAIL: unexpected error");
      process.exit(1);
    });
} else if (isDirectExecution) {
  const port = 8787;
  const loadedEnvFiles = getLoadedEnvFiles();
  const useLlmHelpFlag = process.env.USE_LLM_HELP === LLM_HELP_FLAG;
  const apiKeyPresent = hasOpenAiApiKey();
  const llmHelpEnabled = isLlmHelpEnabled();
  const llmModel = getLlmModelName();
  const selectedHelpProvider = llmHelpEnabled
    ? "OpenAIHelpProvider"
    : "DefaultHelpProvider";
  startHttpServer(port).then(() => {
    console.log(`Boundary HTTP server listening on http://localhost:${port}`);
    console.log(
      loadedEnvFiles.length > 0
        ? `Loaded env: ${loadedEnvFiles.join(", ")}`
        : "Loaded env: none",
    );
    console.log(
      `LLM config: useFlag=${useLlmHelpFlag ? "1" : "0"} hasApiKey=${apiKeyPresent ? "true" : "false"} model=${llmModel}`,
    );
    if (useLlmHelpFlag && !apiKeyPresent) {
      console.warn(
        "LLM help requested (USE_LLM_HELP=1) but OPENAI_API_KEY is missing; using default placeholder help",
      );
    }
    console.log(
      llmHelpEnabled
        ? `LLM help provider: enabled (model=${llmModel})`
        : "LLM help provider: disabled (using default placeholder help)",
    );
    console.log(`Help provider selected: ${selectedHelpProvider}`);
  });
}
