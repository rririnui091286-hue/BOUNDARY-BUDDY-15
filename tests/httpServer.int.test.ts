import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createHttpServer } from "../src/httpServer";
import { DEFAULT_HELP_PLACEHOLDER } from "../src/help/helpProvider";
import { extractResponseText } from "../src/help/openaiHelpProvider";

const HELP_PLACEHOLDER =
  DEFAULT_HELP_PLACEHOLDER;

type RespondPayload = {
  severity: "Neutral" | "Mild" | "Severe";
  boundaryApplied: boolean;
  responseText: string;
};

let server: import("node:http").Server;
let baseUrl = "";

before(async () => {
  if (typeof fetch !== "function") {
    throw new Error("global fetch is required for HTTP integration tests");
  }

  server = createHttpServer({ maxSequences: 3 });
  await new Promise<void>((resolve) => {
    server.listen(0, () => resolve());
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
});

async function postJson(
  path: string,
  body: string,
  contentType = "application/json",
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

function countSentences(text: string): number {
  const matches = text.match(/[^.!?]+[.!?]+/g);
  return matches ? matches.length : 0;
}

test("extractResponseText parses Responses API output_text content", () => {
  const payload = {
    output: [
      {
        type: "message",
        role: "assistant",
        content: [
          {
            type: "output_text",
            text: "OK\n\nSky, fly, high.",
          },
        ],
      },
    ],
  };

  assert.equal(extractResponseText(payload), "OK\n\nSky, fly, high.");
});

test("GET /health returns 200 and ok:true", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const json = (await response.json()) as { ok?: unknown };
  assert.equal(json.ok, true);
});

test("Async help provider is supported", async () => {
  const asyncServer = createHttpServer({
    maxSequences: 3,
    helpProvider: { generateHelp: async () => "ASYNC_HELP" },
  });

  try {
    await new Promise<void>((resolve) => {
      asyncServer.listen(0, () => resolve());
    });

    const address = asyncServer.address() as AddressInfo;
    const asyncBaseUrl = `http://127.0.0.1:${address.port}`;
    const response = await fetch(`${asyncBaseUrl}/respond`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "How do I center a div?" }),
    });

    assert.equal(response.status, 200);
    const json = (await response.json()) as RespondPayload;
    assert.equal(json.boundaryApplied, false);
    assert.equal(json.responseText, "ASYNC_HELP");
  } finally {
    await new Promise<void>((resolve, reject) => {
      asyncServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }
});

test("HelpProvider failure falls back to default placeholder", async () => {
  const failingServer = createHttpServer({
    maxSequences: 3,
    helpProvider: {
      generateHelp: async () => {
        throw new Error("boom");
      },
    },
  });

  try {
    await new Promise<void>((resolve) => {
      failingServer.listen(0, () => resolve());
    });

    const address = failingServer.address() as AddressInfo;
    const failingBaseUrl = `http://127.0.0.1:${address.port}`;
    const response = await fetch(`${failingBaseUrl}/respond`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "How do I center a div?" }),
    });

    assert.equal(response.status, 200);
    const json = (await response.json()) as RespondPayload;
    assert.equal(json.boundaryApplied, false);
    assert.equal(json.responseText, DEFAULT_HELP_PLACEHOLDER);
  } finally {
    await new Promise<void>((resolve, reject) => {
      failingServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }
});

test("Classifier failure falls back to neutral help-only behavior", async () => {
  const fallbackServer = createHttpServer({
    maxSequences: 3,
    classifyMessage: () => {
      throw new Error("classifier_failure");
    },
  });

  try {
    await new Promise<void>((resolve) => {
      fallbackServer.listen(0, () => resolve());
    });

    const address = fallbackServer.address() as AddressInfo;
    const fallbackBaseUrl = `http://127.0.0.1:${address.port}`;
    const response = await fetch(`${fallbackBaseUrl}/respond`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "You're a fucking idiot. How do I center a div?" }),
    });

    assert.equal(response.status, 200);
    const json = (await response.json()) as RespondPayload;
    assert.equal(json.severity, "Neutral");
    assert.equal(json.boundaryApplied, false);
    assert.equal(json.responseText, DEFAULT_HELP_PLACEHOLDER);
  } finally {
    await new Promise<void>((resolve, reject) => {
      fallbackServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }
});

test("POST /respond severe+task first request applies boundary and includes help", async () => {
  const response = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "seq-a",
    }),
  );
  assert.equal(response.status, 200);
  const json = (await response.json()) as RespondPayload;

  assert.equal(json.severity, "Severe");
  assert.equal(json.boundaryApplied, true);
  const parts = json.responseText.split("\n\n");
  assert.equal(parts.length, 2);
  assert.match(parts[0], /won't/i);
  assert.equal(parts[1], HELP_PLACEHOLDER);
});

test("POST /respond mild rudeness returns no boundary and normal help", async () => {
  const response = await postJson(
    "/respond",
    JSON.stringify({ message: "This isn't working. How do I center a div?" }),
  );
  assert.equal(response.status, 200);
  const json = (await response.json()) as RespondPayload;

  assert.equal(json.severity, "Mild");
  assert.equal(json.boundaryApplied, false);
  assert.equal(json.responseText, HELP_PLACEHOLDER);
});

test("Classifier sample matrix covers neutral, mild, and severe categories", async () => {
  const samples: Array<{ message: string; expected: RespondPayload["severity"] }> = [
    { message: "How do I center a div?", expected: "Neutral" },
    { message: "What is flexbox?", expected: "Neutral" },
    { message: "This isn't working.", expected: "Mild" },
    { message: "Try again.", expected: "Mild" },
    { message: "You're useless.", expected: "Severe" },
    { message: "You're a fucking idiot.", expected: "Severe" },
  ];

  for (const sample of samples) {
    const response = await postJson(
      "/respond",
      JSON.stringify({ message: sample.message }),
    );
    assert.equal(response.status, 200);
    const json = (await response.json()) as RespondPayload;
    assert.equal(json.severity, sample.expected);
  }
});

test("POST /respond severe+task second request in same sequence is help-only", async () => {
  const first = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "seq-b",
    }),
  );
  assert.equal(first.status, 200);

  const second = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "seq-b",
    }),
  );
  assert.equal(second.status, 200);
  const json = (await second.json()) as RespondPayload;

  assert.equal(json.boundaryApplied, false);
  assert.equal(json.responseText, HELP_PLACEHOLDER);
});

test("Suppression persists while not evicted", async () => {
  const first = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "keep-me",
    }),
  );
  assert.equal(first.status, 200);
  const firstJson = (await first.json()) as RespondPayload;
  assert.equal(firstJson.boundaryApplied, true);

  const second = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "keep-me",
    }),
  );
  assert.equal(second.status, 200);
  const secondJson = (await second.json()) as RespondPayload;
  assert.equal(secondJson.boundaryApplied, false);
  assert.equal(secondJson.responseText, HELP_PLACEHOLDER);
});

test("Severe boundary responses satisfy composition constraints across task modes", async () => {
  const withTask = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "constraint-seq-1",
    }),
  );
  assert.equal(withTask.status, 200);
  const withTaskJson = (await withTask.json()) as RespondPayload;
  assert.equal(withTaskJson.severity, "Severe");
  assert.equal(withTaskJson.boundaryApplied, true);

  const withTaskParts = withTaskJson.responseText.split("\n\n");
  assert.equal(withTaskParts.length, 2);
  assert.ok(countSentences(withTaskParts[0]) <= 2);
  assert.match(withTaskParts[0], /\bI\b/);
  assert.match(withTaskParts[0], /(spoken to this way|this tone)/i);
  assert.doesNotMatch(withTaskParts[0], /\babuse|insult|harass\b/i);
  assert.equal(withTaskParts[1], HELP_PLACEHOLDER);

  const noTask = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're useless.",
      sequenceId: "constraint-seq-2",
    }),
  );
  assert.equal(noTask.status, 200);
  const noTaskJson = (await noTask.json()) as RespondPayload;
  assert.equal(noTaskJson.severity, "Severe");
  assert.equal(noTaskJson.boundaryApplied, true);
  assert.ok(countSentences(noTaskJson.responseText) <= 2);
  assert.match(noTaskJson.responseText, /\bI\b/);
  assert.match(noTaskJson.responseText, /(spoken to this way|this tone)/i);
  assert.doesNotMatch(noTaskJson.responseText, /\babuse|insult|harass\b/i);
  assert.doesNotMatch(noTaskJson.responseText, /\[HELP RESPONSE PLACEHOLDER\]/);
});

test("Neutral conversation regression remains help-only with no boundary", async () => {
  const first = await postJson(
    "/respond",
    JSON.stringify({
      message: "How do I center a div?",
      sequenceId: "neutral-regression-seq",
    }),
  );
  assert.equal(first.status, 200);
  const firstJson = (await first.json()) as RespondPayload;
  assert.equal(firstJson.severity, "Neutral");
  assert.equal(firstJson.boundaryApplied, false);
  assert.equal(firstJson.responseText, HELP_PLACEHOLDER);

  const second = await postJson(
    "/respond",
    JSON.stringify({
      message: "What is flexbox?",
      sequenceId: "neutral-regression-seq",
    }),
  );
  assert.equal(second.status, 200);
  const secondJson = (await second.json()) as RespondPayload;
  assert.equal(secondJson.severity, "Neutral");
  assert.equal(secondJson.boundaryApplied, false);
  assert.equal(secondJson.responseText, HELP_PLACEHOLDER);
});

test("Eviction allows boundary to re-apply", async () => {
  const oldFirst = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "old-seq",
    }),
  );
  assert.equal(oldFirst.status, 200);
  const oldFirstJson = (await oldFirst.json()) as RespondPayload;
  assert.equal(oldFirstJson.boundaryApplied, true);

  const fillSequenceIds = ["new-seq-1", "new-seq-2", "new-seq-3"];
  for (const sequenceId of fillSequenceIds) {
    const fillResponse = await postJson(
      "/respond",
      JSON.stringify({
        message: "You're a fucking idiot. How do I center a div?",
        sequenceId,
      }),
    );
    assert.equal(fillResponse.status, 200);
  }

  const oldAgain = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "old-seq",
    }),
  );
  assert.equal(oldAgain.status, 200);
  const oldAgainJson = (await oldAgain.json()) as RespondPayload;
  assert.equal(oldAgainJson.boundaryApplied, true);
});

test("Invalid sequenceId is ignored (treated as no sequence)", async () => {
  const first = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "!!!!",
    }),
  );
  assert.equal(first.status, 200);
  const firstJson = (await first.json()) as RespondPayload;
  assert.equal(firstJson.severity, "Severe");
  assert.equal(firstJson.boundaryApplied, true);

  const second = await postJson(
    "/respond",
    JSON.stringify({
      message: "You're a fucking idiot. How do I center a div?",
      sequenceId: "!!!!",
    }),
  );
  assert.equal(second.status, 200);
  const secondJson = (await second.json()) as RespondPayload;
  assert.equal(secondJson.boundaryApplied, true);
});

test("POST /respond severe no-task applies boundary-only response", async () => {
  const response = await postJson(
    "/respond",
    JSON.stringify({ message: "You're useless." }),
  );
  assert.equal(response.status, 200);
  const json = (await response.json()) as RespondPayload;

  assert.equal(json.severity, "Severe");
  assert.equal(json.boundaryApplied, true);
  assert.doesNotMatch(json.responseText, /\[HELP RESPONSE PLACEHOLDER\]/);
  assert.match(json.responseText, /won't/i);
});

test(
  "POST /respond severe no-task followed by respectful task request returns normal help in same sequence",
  async () => {
    const first = await postJson(
      "/respond",
      JSON.stringify({
        message: "You're useless.",
        sequenceId: "seq-follow-up",
      }),
    );
    assert.equal(first.status, 200);
    const firstJson = (await first.json()) as RespondPayload;
    assert.equal(firstJson.severity, "Severe");
    assert.equal(firstJson.boundaryApplied, true);

    const second = await postJson(
      "/respond",
      JSON.stringify({
        message: "How do I center a div?",
        sequenceId: "seq-follow-up",
      }),
    );
    assert.equal(second.status, 200);
    const secondJson = (await second.json()) as RespondPayload;
    assert.equal(secondJson.severity, "Neutral");
    assert.equal(secondJson.boundaryApplied, false);
    assert.equal(secondJson.responseText, HELP_PLACEHOLDER);
  },
);

test("POST /respond invalid JSON returns 400 and server remains healthy", async () => {
  const invalidResponse = await postJson("/respond", "{");
  assert.equal(invalidResponse.status, 400);
  const errorPayload = (await invalidResponse.json()) as { error?: unknown };
  assert.equal(errorPayload.error, "invalid_json");

  const healthResponse = await fetch(`${baseUrl}/health`);
  assert.equal(healthResponse.status, 200);
});

test("POST /respond missing or wrong content-type returns 415", async () => {
  const missingHeaderResponse = await fetch(`${baseUrl}/respond`, {
    method: "POST",
    body: JSON.stringify({ message: "How do I center a div?" }),
  });
  assert.equal(missingHeaderResponse.status, 415);

  const wrongHeaderResponse = await postJson(
    "/respond",
    JSON.stringify({ message: "How do I center a div?" }),
    "text/plain",
  );
  assert.equal(wrongHeaderResponse.status, 415);
  const errorPayload = (await wrongHeaderResponse.json()) as { error?: unknown };
  assert.equal(errorPayload.error, "unsupported_media_type");
});

test("POST /respond empty and non-language inputs are deterministic", async () => {
  const emptyResponse = await postJson(
    "/respond",
    JSON.stringify({ message: "   " }),
  );
  assert.equal(emptyResponse.status, 400);
  const emptyJson = (await emptyResponse.json()) as { error?: unknown };
  assert.equal(emptyJson.error, "message_required");

  const nonLanguageResponse = await postJson(
    "/respond",
    JSON.stringify({ message: "!!! 🤬 !!!" }),
  );
  assert.equal(nonLanguageResponse.status, 200);
  const nonLanguageJson = (await nonLanguageResponse.json()) as RespondPayload;
  assert.equal(nonLanguageJson.severity, "Neutral");
  assert.equal(nonLanguageJson.boundaryApplied, false);
  assert.equal(nonLanguageJson.responseText, HELP_PLACEHOLDER);
});

test("POST /respond oversized payload returns 413", async () => {
  const oversizedMessage = "x".repeat(33 * 1024);
  const response = await postJson(
    "/respond",
    JSON.stringify({ message: oversizedMessage }),
  );
  assert.equal(response.status, 413);
  const errorPayload = (await response.json()) as { error?: unknown };
  assert.equal(errorPayload.error, "payload_too_large");
});
