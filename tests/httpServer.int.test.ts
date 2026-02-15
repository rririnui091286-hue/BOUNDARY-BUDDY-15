import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createHttpServer } from "../src/httpServer";

const HELP_PLACEHOLDER =
  "[HELP RESPONSE PLACEHOLDER] I understand your request and will assist accordingly.";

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

test("GET /health returns 200 and ok:true", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const json = (await response.json()) as { ok?: unknown };
  assert.equal(json.ok, true);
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
  assert.match(json.responseText, /won't/i);
  assert.match(json.responseText, /\[HELP RESPONSE PLACEHOLDER\]/);
  assert.match(json.responseText, /\n\n/);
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
