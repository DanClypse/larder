import fc from 'fast-check';
import { expect, test } from 'vitest';
import { PROTOCOL_VERSION } from '../src/index.ts';

test('RISK-06: the sync protocol version is a positive integer', () => {
  expect(Number.isInteger(PROTOCOL_VERSION)).toBe(true);
  expect(PROTOCOL_VERSION).toBeGreaterThan(0);
});

test('AC-48 harness: fast-check runs property tests and reports a counterexample', () => {
  expect(() => {
    fc.assert(fc.property(fc.integer(), (n) => n < 100));
  }).toThrow(/Counterexample/u);
});
