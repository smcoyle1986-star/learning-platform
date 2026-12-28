import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

export const repository = 'https://github.com/smcoyle1986-star/learning-platform.git';
export const baselineRef = 'refs/heads/codex/production-baseline';
export const projectId = 'prj_P9vv4niGHhXGzSBQFLJVVTMDXx1M';
export const states = {
  staging: 'Staging approved',
  pending: 'Production deployed — pending finalisation',
  verified: 'Production verified — awaiting owner approval',
  complete: 'Release complete',
};
export function requireThat(value, message) { if (!value) throw Error(message); }
export function sha(value) { requireThat(/^[0-9a-f]{40}$/.test(value || ''), 'Expected a full Git SHA.'); return value; }
export function deploymentId(value) { requireThat(/^dpl_[A-Za-z0-9]+$/.test(value || ''), 'Expected a deployment ID.'); return value; }
export function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], {encoding:'utf8', stdio:['ignore','pipe','pipe']}).trim();
}
export function ancestor(cwd, older, newer) {
  try { git(cwd, 'merge-base', '--is-ancestor', sha(older), sha(newer)); return true; } catch { return false; }
}
export function remoteRef(cwd, remote, ref) {
  const result = git(cwd, 'ls-remote', '--refs', remote, ref);
  if (!result) return null;
  const [id, name] = result.split(/\s+/);
  requireThat(name === ref, 'Unexpected remote ref.');
  return sha(id);
}
export function withFreshRepo(remote, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'classendo-release-'));
  try {
    git(dir, 'init', '-q');
    git(dir, 'remote', 'add', 'origin', remote);
    // Keep ancestry checks independent without repeatedly downloading every artwork blob.
    git(dir, 'config', 'remote.origin.promisor', 'true');
    git(dir, 'config', 'remote.origin.partialclonefilter', 'blob:none');
    return fn(dir);
  } finally { rmSync(dir, {recursive:true, force:true}); }
}
export function fetchCommit(dir, ref) {
  git(dir, 'fetch', '--quiet', '--no-tags', '--filter=blob:none', 'origin', ref);
  return sha(git(dir, 'rev-parse', 'FETCH_HEAD^{commit}'));
}
// Fetch by SHA from a fresh repository, independently of the caller's object store.
export function verifySource(remote, source, liveSource) {
  return withFreshRepo(remote, dir => {
    requireThat(fetchCommit(dir, sha(source)) === source, 'GitHub did not return the exact source.');
    const base = fetchCommit(dir, baselineRef);
    requireThat(ancestor(dir, base, source), 'Candidate must descend from the current remote production baseline.');
    if (liveSource !== undefined) {
      requireThat(fetchCommit(dir, sha(liveSource)) === liveSource && ancestor(dir, liveSource, base),
        'The current live source is missing from the remote production baseline.');
    }
    return {baseline:base, tree:sha(git(dir, 'rev-parse', source + '^{tree}'))};
  });
}
export function verifyDeployment(d, id, source, tree) {
  requireThat(d.id === deploymentId(id) && d.projectId === projectId && d.readyState === 'READY' && d.target === 'production', 'Wrong or unready production deployment.');
  requireThat(d.meta?.sourceCommit === sha(source) && d.meta?.sourceTree === sha(tree) && d.meta?.buildProvenance === 'git-archive-v1', 'Deployment source or committed build provenance mismatch.');
}
export function verifyAliases(aliases, id, source) {
  for (const d of aliases) requireThat(d.id === id && d.projectId === projectId && d.readyState === 'READY' && d.meta?.sourceCommit === source, 'Production aliases do not match the approved deployment.');
  requireThat(aliases.length === 2, 'Both production aliases must be verified.');
}
export function releaseRef(id) { return 'refs/heads/codex/releases/' + deploymentId(id); }
export function recordPath(id) { return 'docs/production-releases/' + deploymentId(id) + '.json'; }
export function readRecord(dir, id) { return JSON.parse(readFileSync(join(dir, recordPath(id)), 'utf8')); }
export function writeRecord(dir, id, record) {
  const path = join(dir, recordPath(id));
  mkdirSync(dirname(path), {recursive:true});
  writeFileSync(path, JSON.stringify(record, null, 2) + '\n');
}
export function commitRecord(dir, id, record, message) {
  writeRecord(dir, id, record);
  git(dir, 'add', '--', recordPath(id));
  git(dir, 'commit', '-q', '-m', message);
  return sha(git(dir, 'rev-parse', 'HEAD'));
}
export function pushRef(dir, ref, expected) {
  requireThat(remoteRef(dir, 'origin', ref) === expected, 'Remote ref advanced or changed; reconcile manually.');
  // Ordinary fast-forward push only. Never force or delete a remote ref.
  git(dir, 'push', '--quiet', 'origin', 'HEAD:' + ref);
}
export function checkout(dir, commit, full = false) {
  // Journal updates need only the release records. Final verification requests a full checkout.
  if (!full) git(dir, 'sparse-checkout', 'set', '--no-cone', '/docs/production-releases/');
  git(dir, 'checkout', '--quiet', '--detach', sha(commit));
}
export function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
