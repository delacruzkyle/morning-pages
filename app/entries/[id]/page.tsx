import { notFound } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";

export default async function EntryDetailPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();

  const [entry] = await db.select().from(entries).where(eq(entries.id, id)).limit(1);
  if (!entry) notFound();

  return (
    <div className="space-y-6">
      <Link href="/entries" className="text-sm text-stone-500 hover:text-stone-800">
        &larr; Archive
      </Link>

      <div className="flex items-baseline justify-between text-sm text-stone-400">
        <span>{entry.date}</span>
        <span>{entry.wordCount} words</span>
      </div>

      <div className="whitespace-pre-wrap text-lg leading-relaxed text-stone-800">{entry.body}</div>
    </div>
  );
}
