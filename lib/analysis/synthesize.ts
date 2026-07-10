import Anthropic from "@anthropic-ai/sdk";
import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { SynthesisSchema, type Synthesis, type ExtractionResult } from "./schemas";
import { buildSynthesisSystemPrompt } from "./prompts/synthesis";

const SYNTHESIS_TOOL: Tool = {
  name: "record_synthesis",
  description: "Record the synthesized, structured observation report.",
  input_schema: {
    type: "object",
    properties: {
      periodCovered: {
        type: "object",
        properties: {
          from: { type: "string" },
          to: { type: "string" },
        },
        required: ["from", "to"],
      },
      entryCount: { type: "integer" },
      narrative: { type: "string" },
      themes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            trajectory: { type: "string", enum: ["emerging", "stable", "intensifying", "fading", "gone"] },
            evidence: { type: "string" },
            interpretation: { type: ["string", "null"] },
            confidence: { type: "string", enum: ["low", "medium", "high"] },
          },
          required: ["name", "trajectory", "evidence", "interpretation", "confidence"],
        },
      },
      beliefShifts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            belief: { type: "string" },
            observation: { type: "string" },
            evidence: { type: "string" },
            confidence: { type: "string", enum: ["low", "medium", "high"] },
          },
          required: ["belief", "observation", "evidence", "confidence"],
        },
      },
      emotionalTrajectory: { type: "string" },
      openQuestions: { type: "array", items: { type: "string" } },
    },
    required: [
      "periodCovered",
      "entryCount",
      "narrative",
      "themes",
      "beliefShifts",
      "emotionalTrajectory",
      "openQuestions",
    ],
  },
};

export interface ExtractionForSynthesis {
  date: string;
  extraction: ExtractionResult;
}

export type SynthesizeOutcome =
  | { ok: true; result: Synthesis; model: string }
  | { ok: false; error: string };

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

function buildUserContent(entries: ExtractionForSynthesis[], priorSynthesis: Synthesis | null): string {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const parts: string[] = [];

  parts.push(
    priorSynthesis
      ? `Previous synthesis (covering ${priorSynthesis.periodCovered.from} to ${priorSynthesis.periodCovered.to}, ${priorSynthesis.entryCount} entries):\n${JSON.stringify(priorSynthesis, null, 2)}`
      : "There is no previous synthesis. This is the first one — say so, and be appropriately conservative given the total volume of evidence."
  );

  parts.push(
    `\nExtractions for ${sorted.length} entries in the new period, oldest first (one JSON object per entry, with its date):\n` +
      sorted.map((e) => JSON.stringify({ date: e.date, ...e.extraction })).join("\n")
  );

  parts.push(
    `\nProduce an updated synthesis covering the full period from the earliest entry available (whether from the previous synthesis or these new extractions) through ${sorted[sorted.length - 1]?.date ?? "the latest entry"}.`
  );

  return parts.join("\n");
}

export async function synthesize(
  entries: ExtractionForSynthesis[],
  priorSynthesis: Synthesis | null
): Promise<SynthesizeOutcome> {
  const model = process.env.SYNTHESIS_MODEL || "claude-sonnet-5";
  try {
    const response = await getClient().messages.create({
      model,
      max_tokens: 4096,
      system: buildSynthesisSystemPrompt(),
      messages: [{ role: "user", content: buildUserContent(entries, priorSynthesis) }],
      tools: [SYNTHESIS_TOOL],
      tool_choice: { type: "tool", name: "record_synthesis" },
    });

    const toolUse = response.content.find((block) => block.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Model did not return a record_synthesis tool call");
    }
    const result = SynthesisSchema.parse(toolUse.input);
    return { ok: true, result, model };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
