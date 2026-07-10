// Maintenance script: re-runs Tier 1 extraction for every finalized entry.
// Extraction is idempotent (spec §4), so this is safe to re-run after prompt
// changes. Requires a real ANTHROPIC_API_KEY — this makes live model calls.

import { eq } from "drizzle-orm";
import { db } from "../lib/db/client";
import { entries } from "../lib/db/schema";
import { runExtractionForEntry } from "../lib/analysis/pipeline";

async function main() {
  const finalEntries = await db.select().from(entries).where(eq(entries.status, "final"));
  console.log(`Re-extracting ${finalEntries.length} finalized entries...`);

  for (const entry of finalEntries) {
    process.stdout.write(`  ${entry.date}... `);
    await runExtractionForEntry(entry.id, entry.date, entry.body);
    console.log("done");
  }

  console.log("Re-extraction complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
