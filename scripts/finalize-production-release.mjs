import { markVerified, finalize } from './production-release-lifecycle.mjs';
import { driver } from './vercel-release-driver.mjs';
const [mode, id, reference, ...extra] = process.argv.slice(2);
if (!['--verified','--approve'].includes(mode) || !id || !reference || extra.length)
  throw Error('Usage: node scripts/finalize-production-release.mjs --verified|--approve <deployment-id> <evidence-reference>');
if (mode === '--verified') console.log(markVerified({id, evidence:reference, driver}));
else {
  if (process.env.CLASSENDO_PRODUCTION_FINAL_APPROVED_DEPLOYMENT !== id)
    throw Error('Explicit owner finalisation approval must name this deployment in CLASSENDO_PRODUCTION_FINAL_APPROVED_DEPLOYMENT.');
  console.log('Release complete. Baseline:', finalize({id, approval:reference, driver}));
}
