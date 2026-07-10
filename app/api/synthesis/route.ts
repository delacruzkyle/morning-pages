import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { entries, extractions, syntheses } from "@/lib/db/schema";
import { synthesize, type ExtractionForSynthesis } from "@/lib/analysis/synthesize";
import { SynthesisSchema } from "@/lib/analysis/schemas";

const MIN_NEW_ENTRIES = 7;

export async function GET() {
  const rows = await db.select().from(syntheses).orderBy(desc(syntheses.createdAt));
  const [latest] = rows;

  const finalEntries = await db
    .select({ date: entries.date })
    .from(entries)
    .where(eq(entries.status, "final"));

  const newEntryCount = latest
    ? finalEntries.filter((e) => e.date > latest.toDate).length
    : finalEntries.length;

  return NextResponse.json({
    syntheses: rows.map((s) => ({
      id: s.id,
      fromDate: s.fromDate,
      toDate: s.toDate,
      entryCount: s.entryCount,
      model: s.model,
      createdAt: s.createdAt,
      result: JSON.parse(s.result),
    })),
    totalFinalEntries: finalEntries.length,
    newEntriesSinceLastSynthesis: newEntryCount,
    minNewEntries: MIN_NEW_ENTRIES,
  });
}

export async function POST() {
  const [priorRow] = await db.select().from(syntheses).orderBy(desc(syntheses.createdAt)).limit(1);
  const priorSynthesis = priorRow ? SynthesisSchema.parse(JSON.parse(priorRow.result)) : null;

  const finalEntries = await db
    .select({ id: entries.id, date: entries.date })
    .from(entries)
    .where(eq(entries.status, "final"));

  const newEntries = priorRow ? finalEntries.filter((e) => e.date > priorRow.toDate) : finalEntries;

  if (newEntries.length < MIN_NEW_ENTRIES) {
    return NextResponse.json(
      {
        error: `At least ${MIN_NEW_ENTRIES} new finalized entries are needed since the last synthesis (have ${newEntries.length}).`,
      },
      { status: 400 }
    );
  }

  // Synthesis reads extractions across the whole period covered so far, not
  // just the new entries, so long-running trends stay visible (spec §4).
  const extractionRows = await db
    .select({ date: entries.date, result: extractions.result, status: extractions.status })
    .from(extractions)
    .innerJoin(entries, eq(extractions.entryId, entries.id))
    .where(eq(entries.status, "final"));

  const extractionInputs: ExtractionForSynthesis[] = extractionRows
    .filter((row) => row.status === "ok")
    .map((row) => ({ date: row.date, extraction: JSON.parse(row.result) }));

  if (extractionInputs.length === 0) {
    return NextResponse.json(
      { error: "No successfully extracted entries are available yet to synthesize." },
      { status: 400 }
    );
  }

  const outcome = await synthesize(extractionInputs, priorSynthesis);
  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: 502 });
  }

  const now = new Date().toISOString();
  await db.insert(syntheses).values({
    fromDate: outcome.result.periodCovered.from,
    toDate: outcome.result.periodCovered.to,
    entryCount: outcome.result.entryCount,
    model: outcome.model,
    result: JSON.stringify(outcome.result),
    createdAt: now,
  });

  return NextResponse.json({ ok: true, synthesis: outcome.result });
}
