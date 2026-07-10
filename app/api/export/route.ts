import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { entries, extractions, syntheses, themes } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const [allEntries, allExtractions, allSyntheses, allThemes] = await Promise.all([
    db.select().from(entries),
    db.select().from(extractions),
    db.select().from(syntheses),
    db.select().from(themes),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    entries: allEntries,
    extractions: allExtractions.map((e) => ({
      ...e,
      result: safeParse(e.result),
    })),
    syntheses: allSyntheses.map((s) => ({
      ...s,
      result: safeParse(s.result),
    })),
    themes: allThemes,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="morning-pages-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}

function safeParse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
