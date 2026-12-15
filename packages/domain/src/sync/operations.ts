/** Kinds of household records that operations change. */
export const RECORD_KINDS = ['location', 'product', 'lot'] as const;

/** One of {@link RECORD_KINDS}. */
export type RecordKind = (typeof RECORD_KINDS)[number];

/** A value a record field can hold. Quantities are decimal strings, dates ISO 8601 strings. */
export type FieldValue = string | number | boolean | null;

/** Field values of a record, by field name. */
export type Fields = Readonly<Record<string, FieldValue>>;

/** Creates a record with all its fields. */
export interface CreateOperation {
  op: 'create';
  /** Operation id (UUID); the server applies each id once. */
  id: string;
  /** Device that made the change. */
  deviceId: string;
  kind: RecordKind;
  /** Id of the new record (UUID made on the device). */
  recordId: string;
  fields: Fields;
}

/** Sets one field of a record, saying which version of that field the device had seen. */
export interface SetOperation {
  op: 'set';
  /** Operation id (UUID); the server applies each id once. */
  id: string;
  /** Device that made the change. */
  deviceId: string;
  kind: RecordKind;
  recordId: string;
  field: string;
  value: FieldValue;
  /** The field's version (server `seq`) when the device made the change; 0 if it never saw one. */
  baseVersion: number;
}

/** A change a person made, stated as intent (see "Sync" in docs/DESIGN.md). */
export type Operation = CreateOperation | SetOperation;

/** A value that a concurrent change replaced, kept until a member resolves it (AC-46). */
export interface ConflictCopy {
  field: string;
  /** The replaced value. */
  value: FieldValue;
  /** Sequence number of the operation that replaced it. */
  seq: number;
}

/** A household record as the server stores it and sends it to devices. */
export interface StoredRecord {
  kind: RecordKind;
  id: string;
  /** Sequence number of the record's last change. */
  version: number;
  fields: Fields;
  /** Sequence number of each field's last change. */
  fieldVersions: Readonly<Record<string, number>>;
  conflicts: readonly ConflictCopy[];
}

type FieldRule = (value: FieldValue) => boolean;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const DECIMAL = /^\d{1,12}(\.\d{1,6})?$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * Accepts non-empty text of at most 200 characters.
 * @param v Value to check.
 * @returns True when the value is such text.
 */
const text: FieldRule = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 200;
/**
 * Accepts a record id.
 * @param v Value to check.
 * @returns True when the value is a UUID.
 */
const uuid: FieldRule = (v) => typeof v === 'string' && UUID.test(v);
/**
 * Accepts a quantity: a decimal string with at most 6 fractional digits.
 * @param v Value to check.
 * @returns True when the value is such a decimal string.
 */
const decimal: FieldRule = (v) => typeof v === 'string' && DECIMAL.test(v);
/**
 * Accepts a calendar date (YYYY-MM-DD) or null.
 * @param v Value to check.
 * @returns True when the value is null or a valid date.
 */
const optionalDate: FieldRule = (v) =>
  v === null || (typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v)));

/** Fields of each record kind and the rule each value must meet. Every field is required on create. */
export const FIELD_RULES: Readonly<Record<RecordKind, Readonly<Record<string, FieldRule>>>> = {
  location: { name: text },
  product: { name: text },
  lot: {
    productId: uuid,
    locationId: uuid,
    quantity: decimal,
    unit: text,
    expiresOn: optionalDate,
  },
};

/**
 * Tells whether a string is a lowercase UUID, the form of every record and operation id.
 * @param value String to test.
 * @returns True for a UUID such as `3f2b8c1e-5d4a-4f6b-9c7d-1a2b3c4d5e6f`.
 */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/**
 * Tells whether a value is valid for one field of a record kind.
 * @param kind Record kind.
 * @param field Field name.
 * @param value Proposed value.
 * @returns False for unknown fields and for values that break the field's rule.
 */
export function isValidField(kind: RecordKind, field: string, value: FieldValue): boolean {
  const rule = Object.hasOwn(FIELD_RULES[kind], field) ? FIELD_RULES[kind][field] : undefined;
  return rule?.(value) ?? false;
}
