import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, like } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("query")?.trim();

  const conditions = [eq(entries.status, "final")];
  if (query) conditions.push(like(entries.body, `%${query}%`));

  const rows = await db
    .select()
    .from(entries)
    .where(and(...conditions))
    .orderBy(desc(entries.date));

  return NextResponse.json({
    entries: rows.map((e) => ({
      id: e.id,
      date: e.date,
      firstLine: e.body.split("\n").find((line) => line.trim().length > 0)?.slice(0, 140) ?? "",
      wordCount: e.wordCount,
    })),
  });
}
