import { z } from "zod";

export const ExtractionResultSchema = z.object({
  themes: z.array(
    z.object({
      name: z.string(),
      salience: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    })
  ),
  emotions: z.array(
    z.object({
      name: z.string(),
      intensity: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    })
  ),
  concerns: z.array(z.string()),
  interests: z.array(z.string()),
  beliefs: z.array(z.string()),
  people: z.array(z.string()),
  notable: z.string().nullable(),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

const ConfidenceSchema = z.enum(["low", "medium", "high"]);

export const SynthesisSchema = z.object({
  periodCovered: z.object({
    from: z.string(),
    to: z.string(),
  }),
  entryCount: z.number(),
  narrative: z.string(),
  themes: z.array(
    z.object({
      name: z.string(),
      trajectory: z.enum(["emerging", "stable", "intensifying", "fading", "gone"]),
      evidence: z.string(),
      interpretation: z.string().nullable(),
      confidence: ConfidenceSchema,
    })
  ),
  beliefShifts: z.array(
    z.object({
      belief: z.string(),
      observation: z.string(),
      evidence: z.string(),
      confidence: ConfidenceSchema,
    })
  ),
  emotionalTrajectory: z.string(),
  openQuestions: z.array(z.string()),
});

export type Synthesis = z.infer<typeof SynthesisSchema>;
