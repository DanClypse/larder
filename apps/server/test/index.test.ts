import { PROTOCOL_VERSION } from '@larder/domain';
import { expect, test } from 'vitest';
import { ACCEPTED_PROTOCOL_VERSION } from '../src/index.ts';

test('RISK-06: the server accepts the protocol version the domain package defines', () => {
  expect(ACCEPTED_PROTOCOL_VERSION).toBe(PROTOCOL_VERSION);
});
