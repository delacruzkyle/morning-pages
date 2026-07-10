// Recomputes the denormalized themes table from extractions (spec §5).
// Safe to run any time; themes must always be reconstructable from source data.

import { rebuildThemesFromExtractions } from "../lib/analysis/themes";

rebuildThemesFromExtractions()
  .then(() => {
    console.log("Themes table rebuilt from extractions.");
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
