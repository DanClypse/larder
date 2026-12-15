import type { DatabaseSync, SQLInputValue, StatementSync } from 'node:sqlite';
import {
  SqliteAdapter,
  SqliteDialect,
  type DialectAdapter,
  type SqliteDatabase,
  type SqliteStatement,
} from 'kysely';

/**
 * Kysely's SQLite dialect, with schema changes allowed inside transactions. SQLite supports
 * transactional DDL, so Kysely's migrator then runs all pending migrations in one transaction
 * and a failing one leaves the file unchanged (RISK-14).
 */
export class TransactionalSqliteDialect extends SqliteDialect {
  /**
   * Gives Kysely the adapter that allows schema changes in transactions.
   * @returns The adapter.
   */
  override createAdapter(): DialectAdapter {
    return new TransactionalSqliteAdapter();
  }
}

class TransactionalSqliteAdapter extends SqliteAdapter {
  override get supportsTransactionalDdl(): boolean {
    return true;
  }
}

/**
 * Adapts a `node:sqlite` database to the interface Kysely's `SqliteDialect` expects (D-08).
 * Kysely passes parameters as one array and asks whether a statement returns rows (`reader`);
 * `StatementSync` takes parameters as separate arguments and reports its result columns.
 * Only this file changes if `node:sqlite` does (RISK-12).
 * @param database An open `node:sqlite` database.
 * @returns The same database in Kysely's form.
 */
export function kyselySqlite(database: DatabaseSync): SqliteDatabase {
  return {
    close: () => {
      database.close();
    },
    prepare: (source) => statement(database.prepare(source)),
  };
}

function statement(prepared: StatementSync): SqliteStatement {
  return {
    reader: prepared.columns().length > 0,
    all: (parameters) => prepared.all(...toSqlite(parameters)),
    run: (parameters) => prepared.run(...toSqlite(parameters)),
    iterate: (parameters) => prepared.iterate(...toSqlite(parameters)),
  };
}

/**
 * Converts Kysely's parameters to values `node:sqlite` binds: booleans become 1 or 0.
 * @param parameters Parameters of one query.
 * @returns The same parameters as SQLite values.
 * @throws {@link TypeError} When a parameter has a type SQLite cannot store.
 */
function toSqlite(parameters: readonly unknown[]): SQLInputValue[] {
  return parameters.map((value) => {
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (
      value === null ||
      typeof value === 'number' ||
      typeof value === 'bigint' ||
      typeof value === 'string' ||
      value instanceof Uint8Array
    ) {
      return value;
    }
    throw new TypeError(`SQLite cannot store a parameter of type ${typeof value}.`);
  });
}
