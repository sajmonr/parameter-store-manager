import { describe, expect, it } from 'vitest';
import { mergeKeys, toggleIn, withAll } from './sets';

describe('toggleIn', () => {
  it('adds a missing item and removes a present one, without changing the set', () => {
    const set = new Set(['a']);
    expect([...toggleIn(set, 'b')]).toEqual(['a', 'b']);
    expect([...toggleIn(set, 'a')]).toEqual([]);
    expect([...set]).toEqual(['a']);
  });
});

describe('withAll', () => {
  it('adds or removes every item, without changing the set', () => {
    const set = new Set(['a', 'b']);
    expect([...withAll(set, ['b', 'c'], true)]).toEqual(['a', 'b', 'c']);
    expect([...withAll(set, ['b', 'c'], false)]).toEqual(['a']);
    expect([...set]).toEqual(['a', 'b']);
  });
});

describe('mergeKeys', () => {
  it('adds new keys at the end, each once', () => {
    expect(mergeKeys(['a', 'b'], ['b', 'c', 'c'])).toEqual(['a', 'b', 'c']);
  });
});
