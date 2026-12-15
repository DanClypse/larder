import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slugify } from '../src/slugify.js';

test('lowercases, strips accents and joins words with hyphens', () => {
  assert.equal(slugify('Crème Brûlée Recipes!'), 'creme-brulee-recipes');
});

test('drops leading and trailing separators', () => {
  assert.equal(slugify('  --Hello, World--  '), 'hello-world');
});

test('cuts at a word boundary when maxLength is set', () => {
  assert.equal(slugify('One two three', { maxLength: 7 }), 'one-two');
  assert.equal(slugify('Supercalifragilistic', { maxLength: 5 }), 'super');
});

test('returns an empty string when there is nothing to keep', () => {
  assert.equal(slugify('!!!'), '');
});

test('rejects non-strings', () => {
  assert.throws(() => slugify(42), TypeError);
});
