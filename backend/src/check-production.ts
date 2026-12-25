import { findProblems } from './modules/verificacao/index.ts';
import { requiredEnv } from './shared/env.ts';

const problems = await findProblems(
  { apiUrl: requiredEnv('CHECK_API_URL'), siteUrl: requiredEnv('CHECK_SITE_URL') },
  new Date(),
);

for (const problem of problems) console.error(`✗ ${problem}`);
if (problems.length === 0) console.log('✓ Tudo funcionando.');
process.exitCode = problems.length === 0 ? 0 : 1;
