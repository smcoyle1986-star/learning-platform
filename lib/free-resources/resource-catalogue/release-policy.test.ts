import test from 'node:test';
import assert from 'node:assert/strict';
import { getResource } from './index';
import { minimumDownloadAudience } from './download-policy';

test('download audience preserves free PDFs and early Word, and Premium later Word', () => {
  const early = getResource('L1-01')!;
  const later = getResource('L1-11')!;
  assert.equal(minimumDownloadAudience(early, 'complete', 'pdf'), 'guest');
  assert.equal(minimumDownloadAudience(early, 'complete', 'docx'), 'guest');
  assert.equal(minimumDownloadAudience(later, 'complete', 'pdf'), 'guest');
  assert.equal(minimumDownloadAudience(later, 'complete', 'docx'), 'premium');
  assert.equal(minimumDownloadAudience(later, 'missing', 'pdf'), undefined);
});
