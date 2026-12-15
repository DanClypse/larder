import type { Migration } from 'kysely/migration';

/**
 * Larder's schema migrations, run in name order at start (see "Data" in docs/DESIGN.md).
 * Names are zero-padded numbers with a short description, such as `0001-accounts`. A migration
 * never changes once released; a later one changes what it made.
 */
export const MIGRATIONS: Readonly<Record<string, Migration>> = {};
