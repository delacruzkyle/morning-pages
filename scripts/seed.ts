// Generates ~30 dated, finalized entries with three planted patterns so
// synthesis quality can be checked without waiting a month of real writing
// (spec §8, milestone 3/5):
//   - "running": a stable theme, present in most entries throughout.
//   - "visa-renewal": a concern that is heavy early on, then disappears.
//   - "pottery": an interest that is absent early, then emerges and intensifies.
//
// Extraction JSON is hand-authored here rather than produced by the LLM, so
// this script (and the theme timeline / archive it populates) works even
// without a real ANTHROPIC_API_KEY. Generating an actual synthesis from this
// seed data still requires a real key, since that is a live Tier 2 API call.

import { db } from "../lib/db/client";
import { entries, extractions } from "../lib/db/schema";
import { rebuildThemesFromExtractions } from "../lib/analysis/themes";
import type { ExtractionResult } from "../lib/analysis/schemas";

const DAYS = 30;

function dateNDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function buildEntry(dayIndex: number): { body: string; extraction: ExtractionResult } {
  const hasVisa = dayIndex < 10;
  const hasPottery = dayIndex >= 15;
  const potteryIntensity: 1 | 2 | 3 = dayIndex >= 24 ? 3 : 2;
  const hasRunning = dayIndex % 3 !== 0;

  const lines: string[] = [];
  lines.push(
    hasRunning
      ? "Went for a run this morning before it got too hot. Legs felt decent, nothing special."
      : "Skipped my run today, just didn't have it in me."
  );

  if (hasVisa) {
    lines.push(
      "Still waiting to hear back about the visa renewal. I keep checking the portal even though I know nothing's changed. It's eating up more headspace than I'd like to admit."
    );
  }

  if (hasPottery) {
    lines.push(
      potteryIntensity >= 3
        ? "Spent almost the whole afternoon at the pottery studio again. I think about the wheel when I'm not there, which is new for me."
        : "Went back to the pottery class again. Surprised myself by how much I looked forward to it this week."
    );
  }

  lines.push("Work was fine, nothing dramatic. Had lunch with Sam and complained about the usual things.");

  const themes: ExtractionResult["themes"] = [{ name: "work", salience: 1 }];
  if (hasRunning) themes.push({ name: "running", salience: 2 });
  if (hasVisa) themes.push({ name: "visa-renewal", salience: 3 });
  if (hasPottery) themes.push({ name: "pottery", salience: potteryIntensity });

  const concerns: string[] = [];
  if (hasVisa) concerns.push("uncertainty about visa renewal timeline");

  const interests: string[] = [];
  if (hasPottery) interests.push("pottery / working with the wheel");

  const extraction: ExtractionResult = {
    themes,
    emotions: hasVisa
      ? [{ name: "anxious", intensity: 2 }]
      : hasPottery && potteryIntensity >= 3
        ? [{ name: "absorbed", intensity: 2 }]
        : [{ name: "neutral", intensity: 1 }],
    concerns,
    interests,
    beliefs: [],
    people: ["Sam"],
    notable: null,
  };

  return { body: lines.join(" "), extraction };
}

async function main() {
  const now = new Date().toISOString();
  let created = 0;

  for (let dayIndex = 0; dayIndex < DAYS; dayIndex++) {
    const date = dateNDaysAgo(DAYS - 1 - dayIndex);
    const { body, extraction } = buildEntry(dayIndex);
    const wordCount = body.trim().split(/\s+/).length;

    const [entry] = await db
      .insert(entries)
      .values({ date, body, status: "final", wordCount, createdAt: now, updatedAt: now })
      .onConflictDoNothing()
      .returning({ id: entries.id });

    if (!entry) {
      console.log(`Skipping ${date}: an entry already exists for that date.`);
      continue;
    }

    await db.insert(extractions).values({
      entryId: entry.id,
      model: "seed-script",
      result: JSON.stringify(extraction),
      status: "ok",
      error: null,
      createdAt: now,
    });

    created += 1;
  }

  await rebuildThemesFromExtractions();
  console.log(`Seeded ${created} entries (of ${DAYS} requested) with planted patterns.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
