"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface EntrySummary {
  id: number;
  date: string;
  firstLine: string;
  wordCount: number;
}

export default function ArchivePage() {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handle = setTimeout(() => {
      setLoading(true);
      const params = query ? `?query=${encodeURIComponent(query)}` : "";
      fetch(`/api/entries${params}`)
        .then((r) => r.json())
        .then((data: { entries: EntrySummary[] }) => setEntries(data.entries))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <div className="space-y-6">
      <h1 className="text-lg font-medium text-stone-700">Archive</h1>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search entries..."
        className="w-full rounded border border-stone-300 px-3 py-2 text-sm focus:border-stone-500 focus:outline-none"
      />

      {!loading && entries.length === 0 && (
        <p className="text-sm text-stone-400">
          {query ? "No entries match that search." : "No finalized entries yet."}
        </p>
      )}

      <ul className="divide-y divide-stone-200">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Link
              href={`/entries/${entry.id}`}
              className="flex items-baseline justify-between gap-4 py-3 hover:bg-stone-100"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-700">{entry.date}</div>
                <div className="truncate text-sm text-stone-500">{entry.firstLine}</div>
              </div>
              <div className="shrink-0 text-xs text-stone-400">{entry.wordCount}w</div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
