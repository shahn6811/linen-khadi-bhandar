import { AsyncLocalStorage } from "node:async_hooks";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { initialize } from "./schema.mjs";
import { database } from "./paths.mjs";

const useTurso = Boolean(process.env.TURSO_DATABASE_URL);

if (!useTurso && database !== ":memory:") {
  mkdirSync(dirname(database), { recursive: true, mode: 0o700 });
}

export const client = createClient(
  useTurso
    ? {
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      }
    : {
        url: database === ":memory:" ? ":memory:" : `file:${database}`,
      },
);

const txStore = new AsyncLocalStorage();
const active = () => txStore.getStore() || client;

function normalizeRow(row) {
  if (!row) return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v instanceof ArrayBuffer ? Buffer.from(v) : v;
  }
  return out;
}

export const db = {
  prepare(sql) {
    return {
      async get(...args) {
        const res = await active().execute({ sql, args });
        return normalizeRow(res.rows[0]);
      },
      async all(...args) {
        const res = await active().execute({ sql, args });
        return res.rows.map(normalizeRow);
      },
      async run(...args) {
        const res = await active().execute({ sql, args });
        return {
          changes: res.rowsAffected,
          lastInsertRowid: res.lastInsertRowid,
        };
      },
    };
  },
  async exec(sql) {
    return active().executeMultiple(sql);
  },
};

await initialize(db);

export const revision = async () =>
  (await db.prepare("SELECT revision FROM changes WHERE id=1").get()).revision;

export const owner = async () =>
  db.prepare("SELECT * FROM owner WHERE id=1").get();

export async function transaction(fn) {
  const tx = await client.transaction("write");
  try {
    const result = await txStore.run(tx, fn);
    await tx.commit();
    return result;
  } catch (e) {
    await tx.rollback();
    throw e;
  } finally {
    tx.close();
  }
}