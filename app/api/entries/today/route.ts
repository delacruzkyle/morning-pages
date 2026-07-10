import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";
import { todayLocalDate, wordCount } from "@/lib/dates";

export async function GET() {
  const date = todayLocalDate();
  const [existing] = await db.select().from(entries).where(eq(entries.date, date)).limit(1);
  return NextResponse.json({ entry: existing ?? null });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const text = typeof body?.body === "string" ? body.body : null;
  if (text === null) {
    return NextResponse.json({ error: "Missing body" }, { status: 400 });
  }

  const date = todayLocalDate();
  const now = new Date().toISOString();
  const [existing] = await db.select().from(entries).where(eq(entries.date, date)).limit(1);

  if (existing) {
    if (existing.status === "final") {
      return NextResponse.json({ error: "Today's entry is already finalized." }, { status: 409 });
    }
    await db
      .update(entries)
      .set({ body: text, wordCount: wordCount(text), updatedAt: now })
      .where(eq(entries.id, existing.id));
    return NextResponse.json({ ok: true, savedAt: now });
  }

  await db.insert(entries).values({
    date,
    body: text,
    status: "draft",
    wordCount: wordCount(text),
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, savedAt: now });
}
