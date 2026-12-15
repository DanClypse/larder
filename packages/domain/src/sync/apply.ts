import {
  FIELD_RULES,
  isUuid,
  isValidField,
  type CreateOperation,
  type Operation,
  type SetOperation,
  type StoredRecord,
} from './operations.js';

/** Why the server refused an operation; the device keeps it and shows it to the person. */
export type RejectReason = 'invalid_operation' | 'already_exists' | 'not_found' | 'invalid_field';

/**
 * Outcome of one operation: `applied`, `conflict` (applied, with the replaced value kept as a
 * conflict copy) or `rejected` (nothing changed).
 */
export type ApplyResult =
  | { status: 'applied'; record: StoredRecord }
  | { status: 'conflict'; record: StoredRecord }
  | { status: 'rejected'; reason: RejectReason };

/**
 * Applies one operation to the current state of its record, under the merge rules of
 * REQ-SYNC-02. The server calls it in its one order per household; devices call it to show
 * their own pending changes. Nothing an operation carries is dropped: it is applied, applied
 * with a conflict copy, or rejected back to the device.
 * @param current The record as stored, or undefined when it does not exist.
 * @param operation The operation to apply.
 * @param seq Household sequence number given to this operation.
 * @returns The new record state, or why the operation was refused.
 * @see docs/flows/sync.md
 */
export function applyOperation(
  current: StoredRecord | undefined,
  operation: Operation,
  seq: number,
): ApplyResult {
  if (!isUuid(operation.id) || !isUuid(operation.recordId) || operation.deviceId === '') {
    return { status: 'rejected', reason: 'invalid_operation' };
  }
  if (current !== undefined && current.kind !== operation.kind) {
    return { status: 'rejected', reason: 'invalid_operation' };
  }
  return operation.op === 'create'
    ? applyCreate(current, operation, seq)
    : applySet(current, operation, seq);
}

function applyCreate(
  current: StoredRecord | undefined,
  operation: CreateOperation,
  seq: number,
): ApplyResult {
  if (current !== undefined) return { status: 'rejected', reason: 'already_exists' };
  const names = Object.keys(FIELD_RULES[operation.kind]);
  const given = Object.keys(operation.fields);
  const complete =
    given.length === names.length &&
    names.every((name) => {
      const value = Object.hasOwn(operation.fields, name) ? operation.fields[name] : undefined;
      return value !== undefined && isValidField(operation.kind, name, value);
    });
  if (!complete) return { status: 'rejected', reason: 'invalid_field' };
  return {
    status: 'applied',
    record: {
      kind: operation.kind,
      id: operation.recordId,
      version: seq,
      fields: { ...operation.fields },
      fieldVersions: Object.fromEntries(names.map((name) => [name, seq])),
      conflicts: [],
    },
  };
}

function applySet(
  current: StoredRecord | undefined,
  operation: SetOperation,
  seq: number,
): ApplyResult {
  if (current === undefined) return { status: 'rejected', reason: 'not_found' };
  if (!isValidField(operation.kind, operation.field, operation.value)) {
    return { status: 'rejected', reason: 'invalid_field' };
  }
  const { field, value } = operation;
  const previous = current.fields[field] ?? null;
  const seen = operation.baseVersion >= (current.fieldVersions[field] ?? 0);
  const record: StoredRecord = {
    ...current,
    version: seq,
    fields: { ...current.fields, [field]: value },
    fieldVersions: { ...current.fieldVersions, [field]: seq },
  };
  // The device had not seen the stored value, so it was a concurrent change: keep it (AC-46).
  if (!seen && previous !== value) {
    return {
      status: 'conflict',
      record: { ...record, conflicts: [...current.conflicts, { field, value: previous, seq }] },
    };
  }
  return { status: 'applied', record };
}
