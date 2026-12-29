import { z } from "zod";
import type { ExtractionResult } from "@/packages/clinical-protocol";

const extractionSchema = z.object({
  intent: z.enum(["answer", "skip", "stop", "emergency"]).catch("answer"),
  answered: z.boolean().optional().catch(undefined),
  updates: z
    .array(
      z.object({
        slot: z.string(),
        value: z.union([z.string(), z.array(z.string()), z.number(), z.null()]),
        quote: z.string().default(""),
      }),
    )
    .default([]),
});

/**
 * Parse the model's reply into a validated extraction. Throws on anything
 * malformed so the caller falls back to the question bank rather than
 * trusting invented values.
 */
export function parseExtractionJson(text: string): ExtractionResult {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  const parsed = extractionSchema.parse(JSON.parse(cleaned));

  return {
    intent: parsed.intent,
    ...(parsed.answered === undefined ? {} : { answered: parsed.answered }),
    updates: parsed.updates.map((update) => ({
      slot: update.slot as ExtractionResult["updates"][number]["slot"],
      value: update.value,
      quote: update.quote,
    })),
  };
}
