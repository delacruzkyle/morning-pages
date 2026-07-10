import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { entries, extractions, themes } from "@/lib/db/schema";
import type { ExtractionResult } from "@/lib/analysis/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const themeRows = await db.select().from(themes).orderBy(desc(themes.mentionCount));

  const extractionRows = await db
    .select({ date: entries.date, result: extractions.result })
    .from(extractions)
    .innerJoin(entries, eq(extractions.entryId, entries.id))
    .where(eq(extractions.status, "ok"));

  const datesByTheme = new Map<string, string[]>();
  for (const row of extractionRows) {
    let parsed: ExtractionResult;
    try {
      parsed = JSON.parse(row.result);
    } catch {
      continue;
    }
    for (const theme of parsed.themes ?? []) {
      const list = datesByTheme.get(theme.name) ?? [];
      list.push(row.date);
      datesByTheme.set(theme.name, list);
    }
  }

  return NextResponse.json({
    themes: themeRows.map((t) => ({
      ...t,
      dates: (datesByTheme.get(t.name) ?? []).sort(),
    })),
  });
}
