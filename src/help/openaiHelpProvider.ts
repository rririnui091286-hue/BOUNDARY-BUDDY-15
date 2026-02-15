import type { HelpProvider } from "./helpProvider";

const OPENAI_API_URL = "https://api.openai.com/v1/responses";
const DEFAULT_OPENAI_MODEL = "gpt-4.1-mini";
const SYSTEM_PROMPT =
  "You are a helpful assistant. Answer the user's task succinctly.";

type ResponsesApiResponse = {
  output?: Array<{
    type?: unknown;
    role?: unknown;
    content?: Array<{
      type?: unknown;
      text?: unknown;
    }>;
  }>;
};

export function extractResponseText(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }

  const output = (payload as ResponsesApiResponse).output;
  if (!Array.isArray(output)) {
    return null;
  }

  for (const item of output) {
    if (
      item?.type !== "message" ||
      item?.role !== "assistant" ||
      !Array.isArray(item.content)
    ) {
      continue;
    }

    for (const contentItem of item.content) {
      if (
        contentItem?.type === "output_text" &&
        typeof contentItem.text === "string"
      ) {
        const trimmed = contentItem.text.trim();
        if (trimmed.length > 0) {
          return trimmed;
        }
      }
    }
  }

  return null;
}

export class OpenAIHelpProvider implements HelpProvider {
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string, model = DEFAULT_OPENAI_MODEL) {
    this.apiKey = apiKey;
    this.model = model;
  }

  async generateHelp(message: string): Promise<string> {
    console.debug(`openai_help_provider_invoked model=${this.model}`);

    try {
      const response = await fetch(OPENAI_API_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          instructions: SYSTEM_PROMPT,
          input: message,
        }),
      });

      if (!response.ok) {
        const responseErrorBody = await response.text().catch(() => "");
        const error = new Error("openai_request_failed") as Error & { status?: number };
        error.status = response.status;
        if (responseErrorBody.trim().length > 0) {
          error.message = `openai_request_failed: ${responseErrorBody.slice(0, 300)}`;
        }
        throw error;
      }

      const payload = (await response.json()) as unknown;
      const content = extractResponseText(payload);
      if (content === null) {
        throw new Error("openai_empty_response");
      }

      return content;
    } catch (error) {
      const name = error instanceof Error ? error.name : "UnknownError";
      const messageText =
        error instanceof Error ? error.message : "unknown_openai_provider_error";
      const status =
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof (error as { status?: unknown }).status === "number"
          ? (error as { status: number }).status
          : undefined;

      console.error(
        `openai_help_provider_error model=${this.model} name=${name} message=${messageText}${typeof status === "number" ? ` status=${status}` : ""}`,
      );
      throw error;
    }
  }
}

export { DEFAULT_OPENAI_MODEL };
