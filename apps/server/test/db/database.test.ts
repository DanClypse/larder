import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sql, type Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DatabaseTooNewError, openDatabase } from '../../src/db/database.ts';

interface Tables {
  item: { id: number; name: string; fresh: number };
}

const createItems: Migration = {
  up: async (db) => {
    await db.schema
      .createTable('item')
      .addColumn('id', 'integer', (c) => c.primaryKey())
      .addColumn('name', 'text', (c) => c.notNull())
      .addColumn('fresh', 'integer', (c) => c.notNull())
      .execute();
  },
};
const createNotes: Migration = {
  up: async (db) => {
    await db.schema.createTable('note').addColumn('id', 'integer').execute();
  },
};
const failing: Migration = {
  up: async (db) => {
    await db.schema.createTable('half_done').addColumn('id', 'integer').execute();
    throw new Error('planted failure');
  },
};

let dir: string;
let file: string;
const open: Kysely<Tables>[] = [];

async function openWith(migrations: Record<string, Migration>) {
  const db = await openDatabase<Tables>({ path: file, migrations });
  open.push(db);
  return db;
}

async function tableNames(db: Kysely<Tables>) {
  const result = await sql<{
    name: string;
  }>`select name from sqlite_master where type = 'table' and name not like 'kysely_%' order by name`.execute(
    db,
  );
  return result.rows.map((r) => r.name);
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'larder-db-'));
  file = path.join(dir, 'larder.sqlite');
});

afterEach(async () => {
  await Promise.all(open.splice(0).map((db) => db.destroy()));
  rmSync(dir, { recursive: true, force: true });
});

describe('node:sqlite adapter', () => {
  test('RISK-12: inserts, selects and streams rows through Kysely', async () => {
    const db = await openWith({ '0001-items': createItems });
    await db
      .insertInto('item')
      .values([
        { id: 1, name: 'Milk', fresh: 1 },
        { id: 2, name: 'Rice', fresh: 0 },
      ])
      .execute();
    const rows = await db.selectFrom('item').selectAll().orderBy('id').execute();
    expect(rows).toEqual([
      { id: 1, name: 'Milk', fresh: 1 },
      { id: 2, name: 'Rice', fresh: 0 },
    ]);
    const streamed: string[] = [];
    for await (const row of db.selectFrom('item').select('name').orderBy('id').stream()) {
      streamed.push(row.name);
    }
    expect(streamed).toEqual(['Milk', 'Rice']);
  });

  test('RISK-12: an update reports the rows it changed and booleans bind as 1 or 0', async () => {
    const db = await openWith({ '0001-items': createItems });
    await db.insertInto('item').values({ id: 1, name: 'Milk', fresh: 0 }).execute();
    const result = await db
      .updateTable('item')
      .set({ fresh: sql<number>`${true}` })
      .where('id', '=', 1)
      .executeTakeFirst();
    expect(result.numUpdatedRows).toBe(1n);
    expect(await db.selectFrom('item').select('fresh').executeTakeFirst()).toEqual({ fresh: 1 });
  });

  test('RISK-12: a failing transaction leaves no rows behind', async () => {
    const db = await openWith({ '0001-items': createItems });
    await expect(
      db.transaction().execute(async (trx) => {
        await trx.insertInto('item').values({ id: 1, name: 'Milk', fresh: 1 }).execute();
        throw new Error('planted failure');
      }),
    ).rejects.toThrow('planted failure');
    expect(await db.selectFrom('item').selectAll().execute()).toEqual([]);
  });

  test('AC-61: the database runs in WAL mode with a 64 MB page cache', async () => {
    const db = await openWith({});
    const mode = await sql<{ journal_mode: string }>`pragma journal_mode`.execute(db);
    const cache = await sql<{ cache_size: number }>`pragma cache_size`.execute(db);
    expect(mode.rows[0]?.journal_mode).toBe('wal');
    expect(cache.rows[0]?.cache_size).toBe(-65536);
  });
});

describe('migrations', () => {
  test('RISK-14: pending migrations run in name order and only once', async () => {
    const first = await openWith({ '0001-items': createItems });
    expect(await tableNames(first)).toEqual(['item']);
    await first.destroy();
    open.splice(0);
    const second = await openWith({ '0001-items': createItems, '0002-notes': createNotes });
    expect(await tableNames(second)).toEqual(['item', 'note']);
  });

  test('RISK-14: a failing migration leaves the database as it was', async () => {
    await expect(openWith({ '0001-items': createItems, '0002-failing': failing })).rejects.toThrow(
      'planted failure',
    );
    const db = await openWith({});
    expect(await tableNames(db)).toEqual([]);
  });

  test('RISK-14: a database migrated by a newer version is refused', async () => {
    const newer = await openWith({ '0001-items': createItems, '0002-notes': createNotes });
    await newer.destroy();
    open.splice(0);
    await expect(openWith({ '0001-items': createItems })).rejects.toThrow(DatabaseTooNewError);
  });
});
