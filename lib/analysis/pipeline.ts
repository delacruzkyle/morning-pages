import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { extractions } from "../db/schema";
import { extractEntry } from "./extract";
import { getKnownThemeNames, upsertThemesForEntry } from "./themes";

// Runs extraction for one entry and persists the result (or a pending/failed
// marker) plus theme index updates. Idempotent and safe to re-run — used by
// the finalize API route (fire-and-forget) and scripts/reextract.ts.
export async function runExtractionForEntry(entryId: number, date: string, body: string): Promise<void> {
  const knownThemes = await getKnownThemeNames();
  const outcome = await extractEntry(body, knownThemes);
  const now = new Date().toISOString();
  const [existing] = await db.select().from(extractions).where(eq(extractions.entryId, entryId)).limit(1);

  if (!outcome.ok) {
    if (existing) {
      await db
        .update(extractions)
        .set({ status: "pending", error: outcome.error })
        .where(eq(extractions.entryId, entryId));
    } else {
      await db.insert(extractions).values({
        entryId,
        model: process.env.EXTRACTION_MODEL || "claude-haiku-4-5-20251001",
        result: "{}",
        status: "pending",
        error: outcome.error,
        createdAt: now,
      });
    }
    return;
  }

  const resultJson = JSON.stringify(outcome.result);
  if (existing) {
    await db
      .update(extractions)
      .set({ model: outcome.model, result: resultJson, status: "ok", error: null, createdAt: now })
      .where(eq(extractions.entryId, entryId));
  } else {
    await db.insert(extractions).values({
      entryId,
      model: outcome.model,
      result: resultJson,
      status: "ok",
      error: null,
      createdAt: now,
    });
  }

  await upsertThemesForEntry(
    date,
    outcome.result.themes.map((t) => t.name)
  );
}
