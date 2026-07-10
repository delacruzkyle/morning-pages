import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";
import { todayLocalDate } from "@/lib/dates";
import { runExtractionForEntry } from "@/lib/analysis/pipeline";

export async function POST() {
  const date = todayLocalDate();
  const [existing] = await db.select().from(entries).where(eq(entries.date, date)).limit(1);

  if (!existing) {
    return NextResponse.json({ error: "No entry to finalize for today." }, { status: 404 });
  }
  if (existing.status === "final") {
    return NextResponse.json({ ok: true, alreadyFinal: true });
  }

  const now = new Date().toISOString();
  await db.update(entries).set({ status: "final", updatedAt: now }).where(eq(entries.id, existing.id));

  // Fire-and-forget: analysis runs in the background and never blocks or
  // surfaces in the writing flow (spec §2 Principle 1, §6.1).
  runExtractionForEntry(existing.id, date, existing.body).catch((err) => {
    console.error(`Extraction failed for entry ${existing.id}:`, err);
  });

  return NextResponse.json({ ok: true });
}
