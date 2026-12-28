import {
  repository, baselineRef, projectId, states, requireThat, sha, deploymentId,
  git, ancestor, remoteRef, withFreshRepo, fetchCommit, verifySource,
  verifyDeployment, verifyAliases, releaseRef, recordPath, readRecord,
  commitRecord, pushRef, checkout, same,
} from './production-release-lib.mjs';

export function withLedger(remote, id, fn) {
  return withFreshRepo(remote, dir => {
    const ref = releaseRef(id);
    const tip = remoteRef(dir, 'origin', ref);
    requireThat(tip, 'Release journal is missing. Investigate before proceeding.');
    requireThat(fetchCommit(dir, ref) === tip, 'Release journal changed during fetch.');
    checkout(dir, tip);
    const ledger = readRecord(dir, id);
    requireThat(ledger.id === id && ledger.project === projectId, 'Invalid release journal.');
    return fn({dir, ref, tip, ledger});
  });
}
function saveLedger(ctx, ledger) {
  const tip = commitRecord(ctx.dir, ledger.id, ledger, 'Update release journal ' + ledger.id);
  pushRef(ctx.dir, ctx.ref, ctx.tip);
  ctx.tip = tip;
  ctx.ledger = ledger;
}
function createLedger(remote, ledger) {
  return withFreshRepo(remote, dir => {
    const ref = releaseRef(ledger.id);
    requireThat(!remoteRef(dir, 'origin', ref), 'Release journal already exists.');
    fetchCommit(dir, ledger.source);
    checkout(dir, ledger.source);
    commitRecord(dir, ledger.id, ledger, 'Start release journal ' + ledger.id);
    pushRef(dir, ref, null);
  });
}
function validateLive(driver, ledger) {
  const deployment = driver.deployment(ledger.id);
  verifyDeployment(deployment, ledger.id, ledger.source, ledger.tree);
  verifyAliases(driver.aliases(), ledger.id, ledger.source);
}
function checkStaging(driver, source) {
  const d = driver.staging();
  requireThat(d.projectId === 'prj_5Vv8CgpKIGCphrna01UGtAgtdTiA' && d.readyState === 'READY'
    && (d.meta?.sourceCommit || d.meta?.gitCommitSha) === source, 'Staging does not match the approved source.');
}
// The driver is the sole Vercel boundary. Tests use isolated Git remotes and a fake driver.
export function promote({remote = repository, id, source, approved, driver}) {
  deploymentId(id); sha(source);
  requireThat(approved === source, 'Explicit promotion approval must name the exact source SHA.');
  const proof = verifySource(remote, source);
  const d = driver.deployment(id);
  verifyDeployment(d, id, source, proof.tree);
  const exists = withFreshRepo(remote, dir => remoteRef(dir, 'origin', releaseRef(id)));
  if (!exists) {
    checkStaging(driver, source);
    const aliases = driver.aliases();
    requireThat(aliases.length === 2 && aliases[0].id === aliases[1].id &&
      aliases.every(a => a.projectId === projectId && a.readyState === 'READY'), 'Cannot establish the previous production deployment.');
    const liveSource = aliases[0].meta?.sourceCommit || aliases[0].meta?.gitCommitSha;
    requireThat(aliases.every(a => (a.meta?.sourceCommit || a.meta?.gitCommitSha) === liveSource), 'Live source metadata differs.');
    requireThat(verifySource(remote, source, liveSource).baseline === proof.baseline, 'Baseline changed during preparation.');
    createLedger(remote, {version:1, id, project:projectId, source, tree:proof.tree,
      baselineBefore:proof.baseline, rollback:aliases[0].id, state:states.staging});
  }
  return withLedger(remote, id, ctx => {
    const l = ctx.ledger;
    requireThat(l.source === source && l.tree === proof.tree, 'Journal source mismatch.');
    const aliases = driver.aliases();
    const alreadyLive = aliases.every(a => a.id === id);
    if (alreadyLive) {
      validateLive(driver, l);
      if (l.state === states.staging) saveLedger(ctx, {...l, state:states.pending});
      return ctx.ledger.state;
    }
    requireThat(l.state === states.staging, 'Release journal has already progressed.');
    requireThat(proof.baseline === l.baselineBefore, 'Baseline changed since promotion preparation.');
    requireThat(aliases.every(a => a.id === l.rollback && a.projectId === projectId && a.readyState === 'READY'), 'Production changed before promotion.');
    checkStaging(driver, source);
    // Recheck the remote immediately before the external side effect.
    requireThat(withFreshRepo(remote, dir => remoteRef(dir, 'origin', baselineRef)) === l.baselineBefore, 'Baseline advanced before promotion.');
    driver.promote(id);
    validateLive(driver, l);
    saveLedger(ctx, {...l, state:states.pending});
    return states.pending;
  });
}
export function markVerified({remote = repository, id, evidence, driver}) {
  requireThat(typeof evidence === 'string' && evidence.trim(), 'Provide a production verification reference.');
  return withLedger(remote, id, ctx => {
    const l = ctx.ledger;
    validateLive(driver, l);
    requireThat(l.state === states.pending || l.state === states.verified, 'Release is not awaiting verification.');
    if (l.state === states.verified) { requireThat(l.verification === evidence, 'Verification reference differs.'); return l.state; }
    saveLedger(ctx, {...l, state:states.verified, verification:evidence});
    return states.verified;
  });
}
function releaseRecord(l, approval) {
  return {version:1, deployment:l.id, project:l.project, source:l.source, tree:l.tree,
    rollback:l.rollback, verification:l.verification, ownerApproval:approval};
}
function verifyPublished(remote, l, record, expectedTip) {
  return withFreshRepo(remote, dir => {
    const tip = fetchCommit(dir, baselineRef);
    requireThat(tip === expectedTip, 'Baseline advanced unexpectedly during finalisation.');
    requireThat(ancestor(dir, l.source, tip), 'Published baseline does not contain the deployed source.');
    requireThat(same(readRecordAt(dir, tip, l.id), record), 'Published release record differs.');
    requireThat(fetchCommit(dir, l.source) === l.source, 'Fresh repository cannot retrieve the deployed source.');
    checkout(dir, tip, true);
    requireThat(same(readRecordAt(dir, tip, l.id), record), 'Fresh checkout has the wrong release record.');
    return tip;
  });
}
function readRecordAt(dir, commit, id) {
  return JSON.parse(git(dir, 'show', commit + ':' + recordPath(id)));
}
export function finalize({remote = repository, id, approval, driver}) {
  requireThat(typeof approval === 'string' && approval.trim(), 'Explicit owner approval reference required.');
  return withLedger(remote, id, ctx => {
    let l = ctx.ledger;
    requireThat(l.state === states.verified || l.state === states.complete, 'Production verification is required before owner approval.');
    requireThat(!l.ownerApproval || l.ownerApproval === approval, 'Owner approval reference differs.');
    validateLive(driver, l);
    const record = releaseRecord(l, approval);
    if (l.state === states.complete) {
      verifyPublished(remote, l, record, l.finalBaseline);
      return l.finalBaseline;
    }
    // Persist approval before pushing the baseline so a retry can recover after a lost connection.
    if (!l.ownerApproval) { saveLedger(ctx, {...l, ownerApproval:approval}); l = ctx.ledger; }
    const finalBaseline = withFreshRepo(remote, dir => {
      const current = fetchCommit(dir, baselineRef);
      requireThat(fetchCommit(dir, l.source) === l.source && ancestor(dir, l.source, l.source), 'Source unavailable.');
      if (current !== l.baselineBefore) {
        // Recover only our own exact documentation commit after a successful push.
        const parent = (() => { try { return git(dir, 'rev-parse', current + '^'); } catch { return ''; } })();
        const changed = git(dir, 'diff', '--name-only', l.source, current);
        requireThat(parent === l.source && changed === recordPath(id) &&
          same(readRecordAt(dir, current, id), record), 'Remote baseline advanced unexpectedly; reconcile manually.');
        return current;
      }
      requireThat(ancestor(dir, current, l.source), 'Candidate no longer descends from baseline.');
      checkout(dir, l.source);
      const tip = commitRecord(dir, id, record, 'Record production release ' + id);
      pushRef(dir, baselineRef, current);
      return tip;
    });
    verifyPublished(remote, l, record, finalBaseline);
    validateLive(driver, l);
    saveLedger(ctx, {...l, state:states.complete, finalBaseline});
    // Verify the journal too before reporting completion.
    withLedger(remote, id, fresh => requireThat(fresh.ledger.state === states.complete &&
      fresh.ledger.finalBaseline === finalBaseline, 'Completed journal could not be retrieved.'));
    return finalBaseline;
  });
}
