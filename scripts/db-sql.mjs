// Run SQL against the production Supabase database through the Management API.
// Usage: node --env-file=.env.local scripts/db-sql.mjs supabase/migrations/<file>.sql
//    or: node --env-file=.env.local scripts/db-sql.mjs -e "select 1"
// Needs SUPABASE_ACCESS_TOKEN (personal access token) in .env.local. Never commit it.
import { readFile } from 'node:fs/promises';
const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF || new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://x').hostname.split('.')[0];
if (!token) throw new Error('Set SUPABASE_ACCESS_TOKEN in .env.local first.');
const [flag, value] = process.argv.slice(2);
const query = flag === '-e' ? value : await readFile(flag, 'utf8');
if (!query) throw new Error('Pass a .sql file or -e "<sql>".');
const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }),
});
const body = await response.text();
if (!response.ok) { console.error(response.status, body); process.exit(1); }
console.log(body);
