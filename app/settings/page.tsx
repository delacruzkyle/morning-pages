"use client";

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-lg font-medium text-stone-700">Settings</h1>

      <div className="space-y-2">
        <h2 className="text-sm font-medium uppercase tracking-wide text-stone-400">Backup</h2>
        <p className="text-sm text-stone-600">
          Export every entry, extraction, and synthesis as a single JSON file. This is also your backup —
          the underlying data lives in one SQLite file on disk, which you can copy directly at any time.
        </p>
        <a
          href="/api/export"
          className="inline-block rounded bg-stone-800 px-3 py-1.5 text-sm text-white"
        >
          Export all data
        </a>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-medium uppercase tracking-wide text-stone-400">Privacy</h2>
        <p className="text-sm text-stone-600">
          All data is stored locally in a single SQLite file on this machine. The only external call this
          app makes is sending the text of an entry to the Anthropic API when it is finalized (for
          extraction) and sending accumulated extractions to the Anthropic API when you generate a
          synthesis. Nothing else leaves this machine.
        </p>
      </div>
    </div>
  );
}
