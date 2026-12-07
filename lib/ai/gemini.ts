import { buildUserPrompt, SYSTEM_PROMPT } from "@/lib/ai/prompt";
import type { AggregateSummaryInput } from "@/lib/validation";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY is not set.");
    this.name = "AiNotConfiguredError";
  }
}

const DEFAULT_MODEL = "gemini-2.5-flash";

interface GeminiPart {
  text?: string;
}

interface GeminiCandidate {
  content?: { parts?: GeminiPart[] };
  finishReason?: string;
}

interface GeminiStreamChunk {
  candidates?: GeminiCandidate[];
  promptFeedback?: { blockReason?: string };
}

function modelName(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Streams a plain-text executive summary. The caller receives decoded text
 * chunks (not SSE) so the client can append directly to the UI.
 */
export async function streamExecutiveSummary(
  summary: AggregateSummaryInput,
): Promise<ReadableStream<Uint8Array>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AiNotConfiguredError();

  const model = modelName();
  const supportsThinkingConfig = model.includes("2.5");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: buildUserPrompt(summary) }] }],
        generationConfig: {
          temperature: 0.45,
          topP: 0.9,
          maxOutputTokens: 700,
          ...(supportsThinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
      signal: AbortSignal.timeout(45_000),
    },
  );

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Gemini request failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      let output = "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;

        try {
          const parsed = JSON.parse(payload) as GeminiStreamChunk;
          const parts = parsed.candidates?.[0]?.content?.parts ?? [];
          for (const part of parts) {
            if (part.text) output += part.text;
          }
        } catch {
          // A partial JSON frame can arrive mid-chunk; the next read completes it.
        }
      }

      if (output) controller.enqueue(encoder.encode(output));
    },
    async cancel() {
      await reader.cancel().catch(() => undefined);
    },
  });
}
