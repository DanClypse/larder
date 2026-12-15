/**
 * Version of the sync protocol that clients send as `protocol` on every sync request.
 * The server answers other versions with HTTP 426 (see "Stable contracts" in docs/DESIGN.md).
 */
export const PROTOCOL_VERSION = 1;

export { applyOperation, type ApplyResult, type RejectReason } from './sync/apply.js';
export {
  FIELD_RULES,
  isUuid,
  isValidField,
  RECORD_KINDS,
  type ConflictCopy,
  type CreateOperation,
  type FieldValue,
  type Fields,
  type Operation,
  type RecordKind,
  type SetOperation,
  type StoredRecord,
} from './sync/operations.js';
