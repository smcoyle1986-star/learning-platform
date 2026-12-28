// Prepare with --check; --deploy creates an unaliased production-configured candidate.
// Only run --deploy after the owner approves the exact staged source commit.
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { mkdtempSync, rmSync, readFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { verifySource, repository, projectId, requireThat } from './production-release-lib.mjs';

const [mode, candidateArg] = process.argv.slice(2);
if (!['--check', '--deploy'].includes(mode) || !candidateArg || process.argv.length !== 4) {
  throw Error('Usage: node scripts/deploy-production.mjs --check|--deploy <clean-candidate-worktree>');
}
const cwd = resolve(candidateArg);
const vercel = process.env.VERCEL_BIN || 'vercel';
const git = (...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim();
const api = path => JSON.parse(execFileSync(vercel, ['api', path, '--scope', 'classendo'], { encoding: 'utf8' }));
const run = (command, args, workingDirectory = cwd) => {
  const result = spawnSync(command, args, { cwd:workingDirectory, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(`${command} failed (${result.status})`);
};
// This release deliberately leaves persistent learning disabled. Reject any
// production override, including branch-specific values, that could enable it.
const assertLearningDisabled = variables => {
  for (const item of variables) {
    if (['FLASHCARD_LEARNING_ENABLED', 'NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED'].includes(item.key)
      && item.target?.includes('production') && item.value !== 'false') {
      throw Error(`Persistent learning must be disabled for this release: ${item.key}`);
    }
  }
};
const clean = () => {
  if (git('status', '--porcelain', '--untracked-files=normal')) throw Error('Candidate worktree must be clean.');
};
clean();
const head = git('rev-parse', 'HEAD');
// Require independent remote retrieval before any production candidate upload.
const sourceProof = verifySource(repository, head);
requireThat(sourceProof.tree === git('rev-parse', head + '^{tree}'), 'Remote source tree differs.');
if (mode === '--deploy' && process.env.CLASSENDO_PRODUCTION_APPROVED_COMMIT !== head) {
  throw Error('Owner deployment approval must name the exact commit in CLASSENDO_PRODUCTION_APPROVED_COMMIT.');
}
const live = api('/v13/deployments/classendo.com');
if (live.projectId !== 'prj_P9vv4niGHhXGzSBQFLJVVTMDXx1M' || live.readyState !== 'READY') throw Error('Cannot verify the live production deployment.');
const base = live.meta?.sourceCommit || live.meta?.gitCommitSha;
if (!/^[0-9a-f]{40}$/.test(base || '')) throw Error('Live production source metadata is unavailable.');
requireThat(verifySource(repository, head, base).baseline === sourceProof.baseline, 'Remote baseline changed during preflight.');
try { git('merge-base', '--is-ancestor', base, head); } catch { throw Error('Candidate does not descend from current production.'); }
const staging = api('/v13/deployments/staging.classendo.com');
const stagingSource = staging.meta?.sourceCommit || staging.meta?.gitCommitSha;
if (staging.projectId !== 'prj_5Vv8CgpKIGCphrna01UGtAgtdTiA' || staging.readyState !== 'READY' || stagingSource !== head) {
  throw Error('Branded staging is not READY on the exact candidate commit.');
}
const project = api('/v9/projects/learning-platform');
if (project.id !== 'prj_P9vv4niGHhXGzSBQFLJVVTMDXx1M') throw Error('Wrong production project.');
const variables = api('/v9/projects/learning-platform/env?target=production').envs || [];
assertLearningDisabled(variables);
const required = { NEXT_PUBLIC_CLASSENDO_ENV:'production', NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED:'true', NEXT_PUBLIC_SUPABASE_URL:'https://tsccyjrniiamnwgrtvpw.supabase.co', CLASSENDO_ENV:'production', RESOURCE_LIBRARY_ENABLED:'true' };
for (const [key, value] of Object.entries(required)) {
  const matches = variables.filter(item => item.key === key && item.target?.includes('production') && !item.gitBranch);
  if (matches.length !== 1 || matches[0].value !== value) throw Error(`Production configuration missing or incorrect: ${key}`);
}
console.log(`Verified live ${live.id} (${base}), staging ${staging.id}, and candidate ${head}. Live deployment is the immediate rollback candidate.`);
run('npm', ['run', 'test:release']);
run('./node_modules/.bin/tsc', ['--noEmit']);
run('./node_modules/.bin/eslint', ['app/free-resources/ResourceDownloadButton.tsx', 'app/free-resources/DownloadModal.tsx']);
run('node', ['scripts/check-critical-features.mjs']);
clean();
if (git('rev-parse', 'HEAD') !== head) throw Error('Candidate HEAD changed while checks were running.');
if (mode === '--check') {
  console.log('Production preflight passed. No deployment was created.');
} else {
  // Recheck remote state after the test suite, immediately before uploading.
  const currentLive = api('/v13/deployments/classendo.com');
  const currentStaging = api('/v13/deployments/staging.classendo.com');
  if (currentLive.id !== live.id || currentLive.readyState !== 'READY' || currentStaging.id !== staging.id || currentStaging.readyState !== 'READY') throw Error('Live or staging deployment changed during preflight; start again.');
  const currentVariables = api('/v9/projects/learning-platform/env?target=production').envs || [];
  assertLearningDisabled(currentVariables);
  for (const [key, value] of Object.entries(required)) {
    const matches = currentVariables.filter(item => item.key === key && item.target?.includes('production') && !item.gitBranch);
    if (matches.length !== 1 || matches[0].value !== value) throw Error(`Production configuration changed during preflight: ${key}`);
  }
  // Upload only committed files. Local ignored files and credentials never enter the archive.
  const temp = mkdtempSync(join(tmpdir(), 'classendo-production-build-'));
  try {
    const linked = join(cwd, '.vercel', 'project.json');
    requireThat(JSON.parse(readFileSync(linked, 'utf8')).projectId === projectId, 'Incorrect local Vercel project link.');
    const archive = join(temp, 'source.tar');
    const upload = join(temp, 'upload');
    mkdirSync(upload);
    execFileSync('git', ['-C', cwd, 'archive', '--format=tar', '--output=' + archive, head]);
    execFileSync('tar', ['-xf', archive, '-C', upload]);
    mkdirSync(join(upload, '.vercel'));
    copyFileSync(linked, join(upload, '.vercel', 'project.json'));
    requireThat(verifySource(repository, head).baseline === sourceProof.baseline, 'Remote baseline changed before upload.');
    run(vercel, ['deploy', '--prod', '--skip-domain', '--yes', '--scope', 'classendo', '--project', 'learning-platform',
      '--meta', `sourceCommit=${head}`, '--meta', `sourceTree=${sourceProof.tree}`,
      '--meta', 'buildProvenance=git-archive-v1', '--archive=tgz'], upload);
  } finally { rmSync(temp, {recursive:true, force:true}); }
  console.log('Production candidate created without domain assignment. Verify it before promotion.');
}
