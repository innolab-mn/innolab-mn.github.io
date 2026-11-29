// Fill the `short` field of Contentful courses from content/course-shorts.json
// through the Content Management API.
// Usage:  node --env-file=.env.local scripts/contentful-course-short.mjs          (dry run: shows the changes)
//         node --env-file=.env.local scripts/contentful-course-short.mjs --apply  (saves and publishes)
// Needs CONTENTFUL_MANAGEMENT_TOKEN (personal access token) and CONTENTFUL_SPACE_ID in .env.local. Never commit the token.
// An entry that already had unpublished edits is saved but not published, so those edits are not released by accident.
import { readFile } from 'node:fs/promises';

const token = process.env.CONTENTFUL_MANAGEMENT_TOKEN;
const space = process.env.CONTENTFUL_SPACE_ID;
const env = process.env.CONTENTFUL_ENVIRONMENT || 'master';
const type = process.env.CONTENTFUL_COURSE_TYPE || 'course';
const field = 'short';
const apply = process.argv.includes('--apply');
if (!token || !space) throw new Error('Set CONTENTFUL_MANAGEMENT_TOKEN and CONTENTFUL_SPACE_ID in .env.local first.');

const base = `https://api.contentful.com/spaces/${space}/environments/${env}`;
async function api(path, init = {}) {
  const res = await fetch(base + path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/vnd.contentful.management.v1+json', ...init.headers } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} → ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const shorts = JSON.parse(await readFile(new URL('../content/course-shorts.json', import.meta.url), 'utf8'));
const contentType = await api(`/content_types/${type}`);
const def = contentType.fields.find(f => f.id === field);
if (!def) throw new Error(`Content type "${type}" has no field "${field}". Fields: ${contentType.fields.map(f => f.id).join(', ')}`);
const max = def.validations?.find(v => v.size)?.size?.max ?? (def.type === 'Symbol' ? 256 : Infinity);
const locale = (await api('/locales')).items.find(l => l.default).code;
console.log(`Field "${field}" (${def.type}, max ${max}), locale ${locale}, ${apply ? 'APPLY' : 'dry run'}\n`);

// RichText fields take a document; Symbol/Text fields take the string as is.
const toValue = text => def.type === 'RichText'
  ? { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: text, marks: [], data: {} }] }] }
  : text;
const plain = v => typeof v === 'string' ? v : v?.content ? v.content.map(n => n.value ?? plain(n)).join(v.nodeType === 'document' ? ' ' : '') : '';

const { items } = await api(`/entries?content_type=${type}&limit=200`);
const bySlug = new Map(items.map(e => [e.fields.slug?.[locale], e]));
for (const [slug, text] of Object.entries(shorts)) {
  const entry = bySlug.get(slug);
  if (!entry) { console.log(`✗ ${slug}: not found`); continue; }
  if (text.length > max) { console.log(`✗ ${slug}: ${text.length} chars, field allows ${max}`); continue; }
  const before = plain(entry.fields[field]?.[locale]);
  if (before === text) { console.log(`= ${slug}: already set`); continue; }
  console.log(`→ ${slug}\n    ${before ? 'was: ' + before + '\n    ' : ''}new: ${text}`);
  if (!apply) continue;
  const clean = entry.sys.publishedVersion && entry.sys.version === entry.sys.publishedVersion + 1;
  entry.fields[field] = { ...(entry.fields[field] || {}), [locale]: toValue(text) };
  const saved = await api(`/entries/${entry.sys.id}`, { method: 'PUT', headers: { 'X-Contentful-Version': String(entry.sys.version) }, body: JSON.stringify({ fields: entry.fields }) });
  if (clean) {
    await api(`/entries/${entry.sys.id}/published`, { method: 'PUT', headers: { 'X-Contentful-Version': String(saved.sys.version) } });
    console.log('    saved and published');
  } else console.log('    saved as draft (entry had unpublished edits or was never published), publish it in Contentful');
}
for (const slug of bySlug.keys()) if (slug && !(slug in shorts)) console.log(`· ${slug}: no text in content/course-shorts.json`);
