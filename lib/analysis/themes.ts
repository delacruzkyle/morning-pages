import { asc, desc, eq } from "drizzle-orm";
import { db } from "../db/client";
import { entries, extractions, themes } from "../db/schema";
import { ExtractionResultSchema } from "./schemas";

// The known-theme list is passed into the extraction prompt so new mentions
// get mapped onto existing labels instead of near-duplicate names (spec §4).
export async function getKnownThemeNames(): Promise<string[]> {
  const rows = await db.select({ name: themes.name }).from(themes).orderBy(desc(themes.mentionCount));
  return rows.map((r) => r.name);
}

export async function upsertThemesForEntry(entryDate: string, themeNames: string[]): Promise<void> {
  const uniqueNames = Array.from(new Set(themeNames.map((n) => n.trim()).filter(Boolean)));

  for (const name of uniqueNames) {
    const [existing] = await db.select().from(themes).where(eq(themes.name, name)).limit(1);

    if (existing) {
      await db
        .update(themes)
        .set({
          firstSeen: entryDate < existing.firstSeen ? entryDate : existing.firstSeen,
          lastSeen: entryDate > existing.lastSeen ? entryDate : existing.lastSeen,
          mentionCount: existing.mentionCount + 1,
        })
        .where(eq(themes.id, existing.id));
    } else {
      await db.insert(themes).values({
        name,
        firstSeen: entryDate,
        lastSeen: entryDate,
        mentionCount: 1,
      });
    }
  }
}

// themes is a denormalized index over extractions; it must always be
// reconstructable from source data (spec §5). Used by scripts/rebuild-themes.ts
// and after any re-extraction pass.
export async function rebuildThemesFromExtractions(): Promise<void> {
  await db.delete(themes);

  const rows = await db
    .select({ date: entries.date, result: extractions.result })
    .from(extractions)
    .innerJoin(entries, eq(extractions.entryId, entries.id))
    .orderBy(asc(entries.date));

  for (const row of rows) {
    let parsed;
    try {
      parsed = ExtractionResultSchema.safeParse(JSON.parse(row.result));
    } catch {
      continue;
    }
    if (!parsed.success) continue;
    await upsertThemesForEntry(
      row.date,
      parsed.data.themes.map((t) => t.name)
    );
  }
}
