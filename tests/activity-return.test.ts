import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { activityLabel, activityMayLoseWork, readActivityReturn, safeActivityPath, saveActivityReturn } from '../lib/lessons/activity-return';

test('return destinations stay local and are isolated by account', () => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    setItem: (key: string, value: string) => store.set(key, value),
    getItem: (key: string) => store.get(key) ?? null,
    removeItem: (key: string) => store.delete(key),
  }});
  assert.equal(saveActivityReturn('/worksheets?type=matching', 'teacher-a'), true);
  assert.equal(readActivityReturn('teacher-a')?.label, 'Worksheets');
  assert.equal(readActivityReturn('teacher-b'), null);
  for (const path of ['//example.com', '/\\example.com', 'https://example.com', '/x\nfoo']) assert.equal(safeActivityPath(path), false);
  assert.equal(activityLabel('/games/memory'), 'Games');
  assert.equal(activityMayLoseWork('/games/memory'), true);
  assert.equal(activityMayLoseWork('/games'), false);
});
