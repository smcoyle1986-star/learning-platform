// Pass the source SHA recorded for the currently aliased production deployment.
import { execFileSync } from 'node:child_process';
const [baseline, expected] = process.argv.slice(2);
if (!/^[0-9a-f]{40}$/.test(baseline ?? '') || !/^[0-9a-f]{40}$/.test(expected ?? '')) throw Error('Supply full current production and candidate commit SHAs.');
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
if (git('rev-parse','HEAD') !== expected) throw Error('Candidate is not HEAD.');
if (git('status','--porcelain','--untracked-files=normal')) throw Error('Release worktree must be clean, including untracked files.');
try {git('merge-base','--is-ancestor',baseline,expected);} catch {throw Error('Candidate does not descend from the recorded live production source. Reconcile it before releasing.');}
console.log(`Release source verified: ${expected} descends from ${baseline}; worktree is clean.`);
