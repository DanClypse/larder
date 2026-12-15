import type { Generated } from 'kysely';

/** Tables of the Larder database, as Kysely sees them (see "Data" in docs/DESIGN.md). */
export interface Database {
  accounts: AccountsTable;
  sessions: SessionsTable;
  households: HouseholdsTable;
  memberships: MembershipsTable;
  locations: LocationsTable;
}

/** People who can sign in. Usernames are unique without regard to case. */
export interface AccountsTable {
  id: string;
  username: string;
  /** scrypt hash with its parameters and salt, from `hashPassword`. */
  password_hash: string;
  /** 1 for the instance administrator, who created the instance at first run (AC-07). */
  is_admin: number;
  created_at: string;
}

/** Signed-in devices. Only the SHA-256 of each session token is stored (AC-69). */
export interface SessionsTable {
  token_hash: string;
  account_id: string;
  created_at: string;
  expires_at: string;
}

/** Households and their household sequence number, the one order of their changes. */
export interface HouseholdsTable {
  id: string;
  name: string;
  /** Settings as a JSON object. */
  settings: Generated<string>;
  /** Sequence number of the household's last change. */
  seq: Generated<number>;
  created_at: string;
}

/** Who belongs to which household, with which role. */
export interface MembershipsTable {
  household_id: string;
  account_id: string;
  role: 'owner' | 'member' | 'viewer';
  created_at: string;
}

/** Places where a household keeps items, as synced records. */
export interface LocationsTable {
  household_id: string;
  id: string;
  name: string;
  /** `seq` of the record's last change. */
  version: number;
  /** JSON object: field name to the `seq` of its last change. */
  field_versions: string;
  deleted_at: string | null;
  pending_delete: Generated<number>;
}
