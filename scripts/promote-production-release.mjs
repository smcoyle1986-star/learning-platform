import { promote } from './production-release-lifecycle.mjs';
import { driver } from './vercel-release-driver.mjs';
const [id, source, ...extra] = process.argv.slice(2);
if (!id || !source || extra.length) throw Error('Usage: node scripts/promote-production-release.mjs <deployment-id> <source-sha>');
console.log(promote({id, source, approved:process.env.CLASSENDO_PRODUCTION_APPROVED_COMMIT, driver}));
