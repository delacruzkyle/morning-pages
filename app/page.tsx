"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Mode = "loading" | "writing" | "just-finalized" | "already-final";

interface TodayEntry {
  body: string;
  status: "draft" | "final";
  wordCount: number;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export default function WritePage() {
  const [mode, setMode] = useState<Mode>("loading");
  const [body, setBody] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [finalizing, setFinalizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/entries/today")
      .then((r) => r.json())
      .then((data: { entry: TodayEntry | null }) => {
        if (data.entry?.status === "final") {
          setBody(data.entry.body);
          setMode("already-final");
        } else {
          setBody(data.entry?.body ?? "");
          setMode("writing");
        }
      })
      .catch(() => setMode("writing"));
  }, []);

  const save = useCallback(async (text: string) => {
    setSaveState("saving");
    try {
      const res = await fetch("/api/entries/today", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (!res.ok) throw new Error("save failed");
      setSaveState("saved");
    } catch {
      setSaveState("idle");
    }
  }, []);

  function handleChange(text: string) {
    setBody(text);
    setSaveState("idle");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => save(text), 2500);
  }

  function handleBlur() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    save(body);
  }

  async function handleFinalize() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setFinalizing(true);
    setError(null);
    try {
      await save(body);
      const res = await fetch("/api/entries/finalize", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Could not finalize entry.");
      }
      setMode("just-finalized");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize entry.");
    } finally {
      setFinalizing(false);
    }
  }

  if (mode === "loading") {
    return <div className="text-stone-400">Loading...</div>;
  }

  if (mode === "just-finalized") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-lg text-stone-500">Entry saved.</p>
      </div>
    );
  }

  if (mode === "already-final") {
    return (
      <div className="space-y-4">
        <p className="text-sm text-stone-400">
          Today&apos;s entry is finalized. Come back tomorrow, or browse it in the Archive.
        </p>
        <textarea
          readOnly
          value={body}
          className="min-h-[60vh] w-full resize-none border-none bg-transparent text-stone-500 focus:outline-none"
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-stone-400">
        <span>{countWords(body)} words</span>
        <span>
          {saveState === "saving" && "Saving..."}
          {saveState === "saved" && "Saved"}
        </span>
      </div>

      <textarea
        autoFocus
        value={body}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        placeholder="Start writing..."
        className="min-h-[60vh] w-full resize-none border-none bg-transparent text-lg leading-relaxed text-stone-800 focus:outline-none"
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end">
        <button
          onClick={handleFinalize}
          disabled={finalizing || countWords(body) === 0}
          className="rounded bg-stone-800 px-4 py-2 text-sm text-white disabled:opacity-40"
        >
          {finalizing ? "Saving..." : "Done for today"}
        </button>
      </div>
    </div>
  );
}
