import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";
import { ensureSchema } from "./ensure-schema";

const DATABASE_PATH = process.env.DATABASE_PATH || "./data/morning-pages.db";

declare global {
  // eslint-disable-next-line no-var
  var __morningPagesSqlite: DatabaseSync | undefined;
}

function resolveDbPath(): string {
  if (DATABASE_PATH === ":memory:") return DATABASE_PATH;
  const resolved = path.resolve(process.cwd(), DATABASE_PATH);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  return resolved;
}

function getSqlite(): DatabaseSync {
  if (!global.__morningPagesSqlite) {
    const sqlite = new DatabaseSync(resolveDbPath());
    sqlite.exec("PRAGMA journal_mode = WAL;");
    sqlite.exec("PRAGMA foreign_keys = ON;");
    ensureSchema(sqlite);
    global.__morningPagesSqlite = sqlite;
  }
  return global.__morningPagesSqlite;
}

function rowToArray(row: Record<string, unknown>): unknown[] {
  return Object.values(row);
}

async function proxyCallback(
  sql: string,
  params: unknown[],
  method: "run" | "all" | "values" | "get"
): Promise<{ rows: unknown[] }> {
  const sqlite = getSqlite();
  const stmt = sqlite.prepare(sql);

  if (method === "run") {
    stmt.run(...(params as never[]));
    return { rows: [] };
  }

  if (method === "get") {
    const row = stmt.get(...(params as never[])) as Record<string, unknown> | undefined;
    return { rows: row ? rowToArray(row) : [] };
  }

  const rows = stmt.all(...(params as never[])) as Record<string, unknown>[];
  return { rows: rows.map(rowToArray) };
}

export const db = drizzle(proxyCallback, { schema });
