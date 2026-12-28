import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { git, baselineRef, projectId, states, verifySource, releaseRef, remoteRef, withFreshRepo, fetchCommit } from '../scripts/production-release-lib.mjs';
import { promote, markVerified, finalize } from '../scripts/production-release-lifecycle.mjs';

process.env.GIT_AUTHOR_NAME = 'Release Test';
process.env.GIT_AUTHOR_EMAIL = 'release-test@example.invalid';
process.env.GIT_COMMITTER_NAME = 'Release Test';
process.env.GIT_COMMITTER_EMAIL = 'release-test@example.invalid';
const id = 'dpl_Test123';
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'classendo-fixture-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const remote = join(root, 'remote.git'), work = join(root, 'work');
  execFileSync('git', ['init','--quiet','--bare',remote]);
  git(remote, 'config', 'uploadpack.allowFilter', 'true');
  git(remote, 'config', 'uploadpack.allowAnySHA1InWant', 'true');
  execFileSync('git', ['init','--quiet',work]);
  git(work, 'remote','add','origin',remote);
  writeFileSync(join(work, 'app.txt'), 'baseline');
  git(work, 'add','.'); git(work, 'commit','-qm','base');
  const base = git(work, 'rev-parse','HEAD');
  git(work, 'push','-q','origin','HEAD:' + baselineRef);
  writeFileSync(join(work, 'app.txt'), 'candidate');
  git(work, 'commit','-qam','candidate');
  const source = git(work, 'rev-parse','HEAD'), tree = git(work, 'rev-parse','HEAD^{tree}');
  git(work, 'push','-q','origin','HEAD:refs/heads/candidate');
  let live = 'dpl_Old123';
  const deployment = {id, projectId, readyState:'READY', target:'production',
    meta:{sourceCommit:source, sourceTree:tree, buildProvenance:'git-archive-v1'}};
  const driver = {
    deployment: () => deployment,
    staging: () => ({projectId:'prj_5Vv8CgpKIGCphrna01UGtAgtdTiA', readyState:'READY', meta:{sourceCommit:source}}),
    aliases: () => [1,2].map(() => ({id:live, projectId, readyState:'READY', meta:{sourceCommit:live === id ? source : base}})),
    promote: () => { live = id; },
  };
  const args = {remote, id, source, approved:source, driver};
  return {root, remote, work, base, source, tree, driver, deployment, args,
    hook(content) {
      const path = join(remote, 'hooks', 'pre-receive');
      writeFileSync(path, '#!/bin/sh\n' + content + '\n'); chmodSync(path, 0o755);
      return () => rmSync(path, {force:true});
    },
    advance() {
      git(work, 'checkout','--quiet','--detach',base);
      writeFileSync(join(work,'other.txt'),'other');
      git(work,'add','.'); git(work,'commit','-qm','other release');
      git(work,'push','-q','origin','HEAD:' + baselineRef);
    },
  };
}
test('local-only source and divergent source are rejected', t => {
  const f = fixture(t);
  writeFileSync(join(f.work,'local.txt'),'local'); git(f.work,'add','.'); git(f.work,'commit','-qm','local');
  assert.throws(() => verifySource(f.remote, git(f.work,'rev-parse','HEAD')));
  f.advance();
  assert.throws(() => verifySource(f.remote, f.source), /descend/);
});
test('wrong approval, deployment, provenance and staging fail before promotion', t => {
  const f = fixture(t);
  assert.throws(() => promote({...f.args, approved:f.base}), /approval/);
  f.deployment.meta.sourceCommit = f.base;
  assert.throws(() => promote(f.args), /provenance/);
  f.deployment.meta.sourceCommit = f.source;
  f.deployment.meta.buildProvenance = 'unverified';
  assert.throws(() => promote(f.args), /provenance/);
  f.deployment.meta.buildProvenance = 'git-archive-v1';
  f.driver.staging = () => ({readyState:'ERROR'});
  assert.throws(() => promote(f.args), /Staging/);
});
test('verification and approval required; completion is repeatable and fetchable', t => {
  const f = fixture(t);
  assert.equal(promote(f.args), states.pending);
  assert.equal(promote(f.args), states.pending);
  assert.throws(() => finalize({...f.args, approval:'owner'}), /verification/);
  assert.equal(markVerified({...f.args, evidence:'checks-1'}), states.verified);
  const tip = finalize({...f.args, approval:'owner-1'});
  assert.equal(finalize({...f.args, approval:'owner-1'}), tip);
  assert.throws(() => finalize({...f.args, approval:'other'}), /approval/);
  withFreshRepo(f.remote, dir => {
    assert.equal(fetchCommit(dir, baselineRef), tip);
    assert.equal(fetchCommit(dir, f.source), f.source);
    assert.equal(JSON.parse(git(dir,'show',tip + ':docs/production-releases/' + id + '.json')).source, f.source);
  });
});
test('failed baseline push stays pending and retries safely', t => {
  const f = fixture(t); promote(f.args); markVerified({...f.args, evidence:'checks'});
  const unhook = f.hook('while read old new ref; do [ "$ref" != "' + baselineRef + '" ] || exit 1; done');
  assert.throws(() => finalize({...f.args, approval:'owner'}));
  assert.equal(withFreshRepo(f.remote, dir => remoteRef(dir,'origin',baselineRef)), f.base);
  unhook(); assert.ok(finalize({...f.args, approval:'owner'}));
});
test('interruption after baseline push resumes without another baseline commit', t => {
  const f = fixture(t); promote(f.args); markVerified({...f.args, evidence:'checks'});
  const unhook = f.hook('while read old new ref; do if [ "$ref" = "' + releaseRef(id) + '" ] && git show "$new:docs/production-releases/' + id + '.json" | grep -q "Release complete"; then exit 1; fi; done');
  assert.throws(() => finalize({...f.args, approval:'owner'}));
  const pushed = withFreshRepo(f.remote, dir => remoteRef(dir,'origin',baselineRef));
  assert.notEqual(pushed, f.base);
  unhook(); assert.equal(finalize({...f.args, approval:'owner'}), pushed);
});
test('advanced remote baseline is never overwritten', t => {
  const f = fixture(t); promote(f.args); markVerified({...f.args, evidence:'checks'}); f.advance();
  const advanced = withFreshRepo(f.remote, dir => remoteRef(dir,'origin',baselineRef));
  assert.throws(() => finalize({...f.args, approval:'owner'}), /advanced/);
  assert.equal(withFreshRepo(f.remote, dir => remoteRef(dir,'origin',baselineRef)), advanced);
});
test('lost promotion response is recoverable', t => {
  const f = fixture(t);
  const original = f.driver.promote;
  f.driver.promote = () => { original(); throw Error('connection lost'); };
  assert.throws(() => promote(f.args), /connection lost/);
  assert.equal(promote(f.args), states.pending);
});
test('unrecorded live source and changed aliases block promotion or completion', t => {
  const f = fixture(t);
  const aliases = f.driver.aliases;
  f.driver.aliases = () => aliases().map(a => ({...a, meta:{sourceCommit:f.source}}));
  assert.throws(() => promote(f.args), /missing from the remote production baseline/);
  f.driver.aliases = aliases;
  promote(f.args);
  f.driver.aliases = () => aliases().map((a, i) => i ? {...a, id:'dpl_Other123'} : a);
  assert.throws(() => markVerified({...f.args, evidence:'checks'}), /aliases/);
});
test('journal push failure prevents promotion', t => {
  const f = fixture(t);
  const unhook = f.hook('while read old new ref; do [ "$ref" != "' + releaseRef(id) + '" ] || exit 1; done');
  assert.throws(() => promote(f.args));
  assert.equal(f.driver.aliases()[0].id, 'dpl_Old123');
  unhook();
  assert.equal(promote(f.args), states.pending);
});
