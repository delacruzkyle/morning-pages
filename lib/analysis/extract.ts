import Anthropic from "@anthropic-ai/sdk";
import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { ExtractionResultSchema, type ExtractionResult } from "./schemas";
import { buildExtractionSystemPrompt } from "./prompts/extraction";

const EXTRACTION_TOOL: Tool = {
  name: "record_extraction",
  description: "Record the structured observation extracted from the diary entry.",
  input_schema: {
    type: "object",
    properties: {
      themes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            salience: { type: "integer", enum: [1, 2, 3] },
          },
          required: ["name", "salience"],
        },
      },
      emotions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            intensity: { type: "integer", enum: [1, 2, 3] },
          },
          required: ["name", "intensity"],
        },
      },
      concerns: { type: "array", items: { type: "string" } },
      interests: { type: "array", items: { type: "string" } },
      beliefs: { type: "array", items: { type: "string" } },
      people: { type: "array", items: { type: "string" } },
      notable: { type: ["string", "null"] },
    },
    required: ["themes", "emotions", "concerns", "interests", "beliefs", "people", "notable"],
  },
};

export type ExtractOutcome =
  | { ok: true; result: ExtractionResult; model: string }
  | { ok: false; error: string };

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

async function callModel(body: string, knownThemes: string[], model: string): Promise<ExtractionResult> {
  const response = await getClient().messages.create({
    model,
    max_tokens: 1536,
    system: buildExtractionSystemPrompt(knownThemes),
    messages: [{ role: "user", content: body }],
    tools: [EXTRACTION_TOOL],
    tool_choice: { type: "tool", name: "record_extraction" },
  });

  const toolUse = response.content.find((block) => block.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Model did not return a record_extraction tool call");
  }
  return ExtractionResultSchema.parse(toolUse.input);
}

// Extraction is idempotent and re-runnable (see scripts/reextract.ts). On
// failure it retries once, then reports failure — extraction never blocks or
// interrupts the writing flow (see spec §2 Principle 1 and §6.1).
export async function extractEntry(body: string, knownThemes: string[]): Promise<ExtractOutcome> {
  const model = process.env.EXTRACTION_MODEL || "claude-haiku-4-5-20251001";
  try {
    const result = await callModel(body, knownThemes, model);
    return { ok: true, result, model };
  } catch {
    try {
      const result = await callModel(body, knownThemes, model);
      return { ok: true, result, model };
    } catch (secondError) {
      return {
        ok: false,
        error: secondError instanceof Error ? secondError.message : String(secondError),
      };
    }
  }
}
