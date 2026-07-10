"use client";

import { useEffect, useMemo, useState } from "react";
import type { Synthesis } from "@/lib/analysis/schemas";
import { buildWeeks, dateInWeek } from "@/lib/weeks";

interface SynthesisRow {
  id: number;
  fromDate: string;
  toDate: string;
  entryCount: number;
  model: string;
  createdAt: string;
  result: Synthesis;
}

interface ThemeRow {
  id: number;
  name: string;
  firstSeen: string;
  lastSeen: string;
  mentionCount: number;
  dates: string[];
}

const TRAJECTORY_ORDER: Synthesis["themes"][number]["trajectory"][] = [
  "emerging",
  "intensifying",
  "stable",
  "fading",
  "gone",
];

const TRAJECTORY_LABEL: Record<string, string> = {
  emerging: "Emerging",
  intensifying: "Intensifying",
  stable: "Stable",
  fading: "Fading",
  gone: "Gone",
};

const CONFIDENCE_STYLE: Record<string, string> = {
  low: "bg-stone-100 text-stone-500",
  medium: "bg-amber-100 text-amber-700",
  high: "bg-emerald-100 text-emerald-700",
};

function ConfidenceBadge({ confidence }: { confidence: string }) {
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs ${CONFIDENCE_STYLE[confidence] ?? ""}`}>
      {confidence} confidence
    </span>
  );
}

function ThemeCard({ theme }: { theme: Synthesis["themes"][number] }) {
  return (
    <div className="rounded border border-stone-200 p-3">
      <div className="flex items-center justify-between">
        <span className="font-medium text-stone-800">{theme.name}</span>
        <ConfidenceBadge confidence={theme.confidence} />
      </div>
      <p className="mt-1 text-sm text-stone-600">{theme.evidence}</p>
      {theme.interpretation && (
        <p className="mt-1 text-sm italic text-stone-500">
          <span className="not-italic text-stone-400">interpretation: </span>
          {theme.interpretation}
        </p>
      )}
    </div>
  );
}

function ThemeTimeline({ themes }: { themes: ThemeRow[] }) {
  const allDates = themes.flatMap((t) => t.dates).sort();
  if (allDates.length === 0) return null;

  const today = new Date().toISOString().slice(0, 10);
  const weeks = buildWeeks(allDates[0], today);
  const sortedThemes = [...themes].sort((a, b) => b.mentionCount - a.mentionCount);

  return (
    <div className="space-y-3 overflow-x-auto">
      {sortedThemes.map((theme) => (
        <div key={theme.id} className="flex items-center gap-3 text-sm">
          <span className="w-40 shrink-0 truncate text-stone-600">{theme.name}</span>
          <div className="flex gap-[2px]">
            {weeks.map((week) => {
              const present = theme.dates.some((d) => dateInWeek(d, week));
              return (
                <div
                  key={week.start}
                  title={`${week.start} – ${week.end}`}
                  className={`h-3 w-3 shrink-0 rounded-sm ${present ? "bg-stone-700" : "bg-stone-100"}`}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function SynthesisView({ synthesis }: { synthesis: SynthesisRow }) {
  const grouped = useMemo(() => {
    const map = new Map<string, Synthesis["themes"]>();
    for (const t of synthesis.result.themes) {
      const list = map.get(t.trajectory) ?? [];
      list.push(t);
      map.set(t.trajectory, list);
    }
    return map;
  }, [synthesis]);

  return (
    <div className="space-y-8">
      <div className="text-xs text-stone-400">
        {synthesis.fromDate} – {synthesis.toDate} · {synthesis.entryCount} entries · generated{" "}
        {synthesis.createdAt.slice(0, 10)}
      </div>

      <div className="space-y-4 text-stone-800">
        {synthesis.result.narrative.split("\n\n").map((para, i) => (
          <p key={i} className="leading-relaxed">
            {para}
          </p>
        ))}
      </div>

      {TRAJECTORY_ORDER.filter((traj) => grouped.has(traj)).map((traj) => (
        <div key={traj} className="space-y-2">
          <h3 className="text-sm font-medium uppercase tracking-wide text-stone-400">
            {TRAJECTORY_LABEL[traj]}
          </h3>
          <div className="space-y-2">
            {grouped.get(traj)!.map((theme) => (
              <ThemeCard key={theme.name} theme={theme} />
            ))}
          </div>
        </div>
      ))}

      {synthesis.result.beliefShifts.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium uppercase tracking-wide text-stone-400">Belief shifts</h3>
          <div className="space-y-2">
            {synthesis.result.beliefShifts.map((b, i) => (
              <div key={i} className="rounded border border-stone-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-stone-800">{b.belief}</span>
                  <ConfidenceBadge confidence={b.confidence} />
                </div>
                <p className="mt-1 text-sm italic text-stone-500">
                  <span className="not-italic text-stone-400">interpretation: </span>
                  {b.observation}
                </p>
                <p className="mt-1 text-sm text-stone-600">{b.evidence}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium uppercase tracking-wide text-stone-400">Emotional trajectory</h3>
        <p className="text-sm leading-relaxed text-stone-600">{synthesis.result.emotionalTrajectory}</p>
      </div>

      {synthesis.result.openQuestions.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium uppercase tracking-wide text-stone-400">Open questions</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-stone-600">
            {synthesis.result.openQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function PatternsPage() {
  const [syntheses, setSyntheses] = useState<SynthesisRow[]>([]);
  const [themes, setThemes] = useState<ThemeRow[]>([]);
  const [newEntries, setNewEntries] = useState(0);
  const [minNewEntries, setMinNewEntries] = useState(7);
  const [totalFinalEntries, setTotalFinalEntries] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [synthesisRes, themesRes] = await Promise.all([
      fetch("/api/synthesis").then((r) => r.json()),
      fetch("/api/themes").then((r) => r.json()),
    ]);
    setSyntheses(synthesisRes.syntheses);
    setNewEntries(synthesisRes.newEntriesSinceLastSynthesis);
    setMinNewEntries(synthesisRes.minNewEntries);
    setTotalFinalEntries(synthesisRes.totalFinalEntries);
    setThemes(themesRes.themes);
    setSelectedId((prev) => prev ?? synthesisRes.syntheses[0]?.id ?? null);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleGenerate() {
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await fetch("/api/synthesis", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not generate synthesis.");
      await load();
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : "Could not generate synthesis.");
    } finally {
      setGenerating(false);
    }
  }

  const selected = syntheses.find((s) => s.id === selectedId) ?? null;
  const canGenerate = newEntries >= minNewEntries;

  if (loading) {
    return <div className="text-stone-400">Loading...</div>;
  }

  return (
    <div className="space-y-10">
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-lg font-medium text-stone-700">Patterns</h1>
        <div className="text-right">
          <button
            onClick={handleGenerate}
            disabled={!canGenerate || generating}
            className="rounded bg-stone-800 px-3 py-1.5 text-sm text-white disabled:opacity-40"
          >
            {generating ? "Generating..." : "Generate synthesis"}
          </button>
          <p className="mt-1 text-xs text-stone-400">
            {canGenerate
              ? `${newEntries} new entries ready.`
              : `${newEntries} of ${minNewEntries} new entries needed.`}
          </p>
        </div>
      </div>

      {generateError && <p className="text-sm text-red-600">{generateError}</p>}

      {syntheses.length === 0 ? (
        <div className="rounded border border-stone-200 p-6 text-sm text-stone-500">
          <p>
            Keep writing. Meaningful patterns need at least a couple of weeks of entries — you have{" "}
            {totalFinalEntries} finalized so far.
          </p>
        </div>
      ) : (
        selected && <SynthesisView synthesis={selected} />
      )}

      {themes.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-stone-400">Theme timeline</h2>
          <ThemeTimeline themes={themes} />
        </div>
      )}

      {syntheses.length > 1 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-stone-400">Synthesis history</h2>
          <ul className="divide-y divide-stone-200">
            {syntheses.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full py-2 text-left text-sm ${
                    s.id === selectedId ? "font-medium text-stone-800" : "text-stone-500"
                  }`}
                >
                  {s.fromDate} – {s.toDate} ({s.entryCount} entries)
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
