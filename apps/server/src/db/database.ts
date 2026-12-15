import { DatabaseSync } from 'node:sqlite';
import { Kysely } from 'kysely';
import { Migrator, type Migration } from 'kysely/migration';
import { MIGRATIONS } from './migrations.js';
import { kyselySqlite, TransactionalSqliteDialect } from './sqlite.js';

/** Raised when the database file was migrated by a newer Larder than this one. */
export class DatabaseTooNewError extends Error {
  override name = 'DatabaseTooNewError';
}

/** Options for {@link openDatabase}. */
export interface DatabaseOptions {
  /** Path of the SQLite file, or `:memory:`. */
  path: string;
  /** Migrations by name; names sort in the order they run. Larder's own list by default. */
  migrations?: Readonly<Record<string, Migration>>;
}

/**
 * Opens the SQLite database through Kysely and brings its schema up to date.
 * WAL mode lets reads run during a write; the page cache is capped at 64 MB (AC-61).
 * All pending migrations run in one transaction, so a failing one leaves the file unchanged
 * (RISK-14).
 * @param options File path and migrations.
 * @returns The open database. Call `destroy()` to close it.
 * @throws {@link DatabaseTooNewError} When the file holds migrations this version does not know.
 */
export async function openDatabase<Tables>(options: DatabaseOptions): Promise<Kysely<Tables>> {
  const sqlite = new DatabaseSync(options.path);
  sqlite.exec(
    [
      'PRAGMA journal_mode = WAL',
      'PRAGMA synchronous = NORMAL',
      'PRAGMA foreign_keys = ON',
      'PRAGMA busy_timeout = 5000',
      // Negative means kibibytes: 65536 KiB is 64 MB.
      'PRAGMA cache_size = -65536',
    ].join(';\n'),
  );
  const db = new Kysely<Tables>({
    dialect: new TransactionalSqliteDialect({ database: kyselySqlite(sqlite) }),
  });

  const migrations = { ...(options.migrations ?? MIGRATIONS) };
  const migrator = new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(migrations) },
  });
  const { error } = await migrator.migrateToLatest();
  if (error !== undefined) {
    await db.destroy();
    // Kysely reports a previously run migration that this code lacks as "missing".
    if (
      error instanceof Error &&
      /previously executed migration .* is missing/u.test(error.message)
    ) {
      throw new DatabaseTooNewError(
        'The database was created by a newer version of Larder. Run that version or newer.',
        { cause: error },
      );
    }
    throw error instanceof Error ? error : new Error('Migration failed.', { cause: error });
  }
  return db;
}
