import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { applyOperation, type ApplyResult } from '../../src/sync/apply.ts';
import type { Fields, Operation, SetOperation, StoredRecord } from '../../src/sync/operations.ts';

const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const LOCATION = uuid(1);
const PRODUCT = uuid(2);
const LOT = uuid(3);

const createLocation: Operation = {
  op: 'create',
  id: uuid(100),
  deviceId: 'phone',
  kind: 'location',
  recordId: LOCATION,
  fields: { name: 'Pantry' },
};

function rename(n: number, name: string, baseVersion: number, deviceId = 'phone'): SetOperation {
  return {
    op: 'set',
    id: uuid(200 + n),
    deviceId,
    kind: 'location',
    recordId: LOCATION,
    field: 'name',
    value: name,
    baseVersion,
  };
}

function recordOf(result: ApplyResult): StoredRecord {
  if (result.status === 'rejected') throw new Error(`rejected: ${result.reason}`);
  return result.record;
}

describe('create', () => {
  test('AC-13: a create with every valid field makes the record at the given seq', () => {
    const lot: Operation = {
      op: 'create',
      id: uuid(101),
      deviceId: 'phone',
      kind: 'lot',
      recordId: LOT,
      fields: {
        productId: PRODUCT,
        locationId: LOCATION,
        quantity: '0.5',
        unit: 'kg',
        expiresOn: null,
      },
    };
    const result = applyOperation(undefined, lot, 7);
    expect(result.status).toBe('applied');
    expect(recordOf(result)).toMatchObject({ id: LOT, version: 7, conflicts: [] });
    expect(recordOf(result).fieldVersions).toEqual({
      productId: 7,
      locationId: 7,
      quantity: 7,
      unit: 7,
      expiresOn: 7,
    });
  });

  test('RISK-07: a create for an existing record or with missing, unknown or invalid fields is rejected', () => {
    const existing = recordOf(applyOperation(undefined, createLocation, 1));
    expect(applyOperation(existing, createLocation, 2)).toEqual({
      status: 'rejected',
      reason: 'already_exists',
    });
    const invalid: Fields[] = [{}, { name: '' }, { name: 'Pantry', colour: 'red' }, { name: 3 }];
    for (const fields of invalid) {
      expect(applyOperation(undefined, { ...createLocation, fields }, 2)).toEqual({
        status: 'rejected',
        reason: 'invalid_field',
      });
    }
    expect(applyOperation(undefined, { ...createLocation, recordId: 'pantry' }, 2)).toEqual({
      status: 'rejected',
      reason: 'invalid_operation',
    });
  });

  test('AC-13: lot quantities are decimal strings with at most 6 fractional digits', () => {
    const base = {
      op: 'create' as const,
      id: uuid(102),
      deviceId: 'phone',
      kind: 'lot' as const,
      recordId: LOT,
    };
    const fields = (quantity: string) => ({
      productId: PRODUCT,
      locationId: LOCATION,
      quantity,
      unit: 'g',
      expiresOn: '2027-01-31',
    });
    expect(applyOperation(undefined, { ...base, fields: fields('250') }, 1).status).toBe('applied');
    for (const bad of ['-1', '1e3', '0.1234567', '']) {
      expect(applyOperation(undefined, { ...base, fields: fields(bad) }, 1).status).toBe(
        'rejected',
      );
    }
  });
});

describe('set', () => {
  test('AC-46: a set that saw the stored value replaces it without a conflict copy', () => {
    const created = recordOf(applyOperation(undefined, createLocation, 1));
    const result = applyOperation(created, rename(1, 'Larder shelf', 1), 2);
    expect(result.status).toBe('applied');
    expect(recordOf(result).fields).toEqual({ name: 'Larder shelf' });
    expect(recordOf(result).fieldVersions).toEqual({ name: 2 });
  });

  test('AC-46, RISK-01: a set based on an older version applies and keeps the replaced value', () => {
    const created = recordOf(applyOperation(undefined, createLocation, 1));
    const first = recordOf(applyOperation(created, rename(1, 'Cellar', 1, 'phone'), 2));
    // The laptop had only seen version 1 when it renamed the location.
    const result = applyOperation(first, rename(2, 'Cupboard', 1, 'laptop'), 3);
    expect(result.status).toBe('conflict');
    expect(recordOf(result).fields).toEqual({ name: 'Cupboard' });
    expect(recordOf(result).conflicts).toEqual([{ field: 'name', value: 'Cellar', seq: 3 }]);
  });

  test('AC-46: a concurrent set of the same value is no conflict', () => {
    const created = recordOf(applyOperation(undefined, createLocation, 1));
    const first = recordOf(applyOperation(created, rename(1, 'Cellar', 1), 2));
    expect(applyOperation(first, rename(2, 'Cellar', 1, 'laptop'), 3).status).toBe('applied');
  });

  test('RISK-07: a set of a missing record, an unknown field or another kind is rejected', () => {
    const created = recordOf(applyOperation(undefined, createLocation, 1));
    expect(applyOperation(undefined, rename(1, 'Cellar', 1), 2)).toEqual({
      status: 'rejected',
      reason: 'not_found',
    });
    expect(applyOperation(created, { ...rename(1, 'x', 1), field: 'colour' }, 2)).toEqual({
      status: 'rejected',
      reason: 'invalid_field',
    });
    expect(applyOperation(created, { ...rename(1, 'x', 1), kind: 'product' }, 2)).toEqual({
      status: 'rejected',
      reason: 'invalid_operation',
    });
  });
});

describe('server order', () => {
  // Each step: which device renames, to which name, and how many versions behind its view is.
  const step = fc.record({
    device: fc.constantFrom('a', 'b', 'c', 'd', 'e'),
    name: fc.constantFrom('Pantry', 'Fridge', 'Freezer', 'Cellar', 'Shelf'),
    behind: fc.nat({ max: 3 }),
  });

  // Applies the steps in order, with base versions taken from the field's version history.
  function run(steps: readonly { device: string; name: string; behind: number }[]) {
    let record = recordOf(applyOperation(undefined, createLocation, 1));
    const history = [{ version: 1, value: 'Pantry' as string }];
    const expectedCopies: { field: string; value: string; seq: number }[] = [];
    const log: SetOperation[] = [];
    steps.forEach((s, i) => {
      const seq = i + 2;
      const seen = history[Math.max(0, history.length - 1 - s.behind)] ?? history[0];
      const stored = history[history.length - 1];
      if (seen === undefined || stored === undefined) throw new Error('empty history');
      const operation = rename(i, s.name, seen.version, s.device);
      log.push(operation);
      if (seen.version < stored.version && stored.value !== s.name) {
        expectedCopies.push({ field: 'name', value: stored.value, seq });
      }
      record = recordOf(applyOperation(record, operation, seq));
      history.push({ version: seq, value: s.name });
    });
    return { record, expectedCopies, log };
  }

  test('AC-48, RISK-01: any sequence of concurrent renames ends on the last value and loses none', () => {
    fc.assert(
      fc.property(fc.array(step, { minLength: 1, maxLength: 30 }), (steps) => {
        const { record, expectedCopies } = run(steps);
        expect(record.fields.name).toBe(steps[steps.length - 1]?.name);
        expect(record.conflicts).toEqual(expectedCopies);
      }),
    );
  });

  test('AC-48: replaying the same server log gives the same state on every device', () => {
    fc.assert(
      fc.property(fc.array(step, { minLength: 1, maxLength: 30 }), (steps) => {
        const { record, log } = run(steps);
        let replica = recordOf(applyOperation(undefined, createLocation, 1));
        log.forEach((operation, i) => {
          replica = recordOf(applyOperation(replica, operation, i + 2));
        });
        expect(replica).toEqual(record);
      }),
    );
  });
});
