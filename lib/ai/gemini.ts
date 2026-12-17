import { buildUserPrompt, SYSTEM_PROMPT } from "@/lib/ai/prompt";
import {
  summaryBulletsSchema,
  type AggregateSummaryInput,
  type SummaryBullets,
} from "@/lib/validation";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY is not set.");
    this.name = "AiNotConfiguredError";
  }
}

/** The model answered, but not with exactly three valid bullets (after one retry). */
export class SummaryFormatError extends Error {
  constructor(reason: string) {
    super(`Summary failed validation after one retry: ${reason}`);
    this.name = "SummaryFormatError";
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

interface GeminiResponse {
  candidates?: GeminiCandidate[];
  promptFeedback?: { blockReason?: string };
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    bullets: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          body: { type: "STRING" },
        },
        required: ["label", "body"],
      },
    },
  },
  required: ["bullets"],
} as const;

function modelName(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Generates an executive summary as structured JSON and checks it: the reply
 * must be exactly three non-empty bullets. If it is not, the model gets one
 * more try with the reason for the rejection. Returns the validated bullets.
 */
export async function generateExecutiveSummary(
  summary: AggregateSummaryInput,
): Promise<SummaryBullets> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AiNotConfiguredError();

  const model = modelName();
  const supportsThinkingConfig = model.includes("2.5");
  let feedback = "";
  let lastReason = "no response";

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: buildUserPrompt(summary) + feedback }] }],
          generationConfig: {
            temperature: 0.45,
            topP: 0.9,
            maxOutputTokens: 900,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            ...(supportsThinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
        signal: AbortSignal.timeout(45_000),
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Gemini request failed (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      );
    }

    const payload = (await response.json()) as GeminiResponse;
    if (payload.promptFeedback?.blockReason) {
      lastReason = `the request was blocked (${payload.promptFeedback.blockReason})`;
    } else {
      const text = (payload.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? "")
        .join("")
        .trim();

      if (!text) {
        lastReason = "the response was empty";
      } else {
        try {
          const result = summaryBulletsSchema.safeParse(JSON.parse(text) as unknown);
          if (result.success) return result.data;
          const count = Array.isArray((JSON.parse(text) as { bullets?: unknown }).bullets)
            ? ` It had ${((JSON.parse(text) as { bullets: unknown[] }).bullets ?? []).length} bullets.`
            : "";
          lastReason = `${result.error.issues[0]?.message ?? "the JSON did not match the expected shape"}.${count}`;
        } catch {
          lastReason = "the response was not valid JSON";
        }
      }
    }

    feedback = `\n\nYour previous response was rejected: ${lastReason} Reply with only the JSON object {"bullets": [...]} that has exactly three bullets, each with a short "label" and a "body".`;
  }

  throw new SummaryFormatError(lastReason);
}
