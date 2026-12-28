import { execFileSync } from 'node:child_process';
const cli = process.env.VERCEL_BIN || 'vercel';
const run = args => execFileSync(cli, args, {encoding:'utf8', maxBuffer:32 * 1024 * 1024, stdio:['ignore','pipe','pipe']});
const api = ref => JSON.parse(run(['api', '/v13/deployments/' + ref, '--scope', 'classendo']));
export const driver = {
  deployment: api,
  staging: () => api('staging.classendo.com'),
  aliases: () => ['classendo.com', 'www.classendo.com'].map(api),
  promote: id => { run(['promote', id, '--scope', 'classendo', '--yes']); },
};
