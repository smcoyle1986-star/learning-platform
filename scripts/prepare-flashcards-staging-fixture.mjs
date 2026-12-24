// Offline review package only. This script has no network or apply mode.
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const plan = JSON.parse(await readFile(new URL('../docs/flashcards-staging-release/fixture-plan.json', import.meta.url), 'utf8'));
if (plan.stagingProjectRef !== 'abtlfkrxdxbhgkjgqxiu' || plan.version !== 1) throw new Error('Unexpected fixture target or version');
const root = await mkdtemp(join(tmpdir(), 'classendo-staging-flashcards-review-'));
const assetDir = join(root, 'assets'); await mkdir(assetDir);
const origin = 'https://abtlfkrxdxbhgkjgqxiu.supabase.co/storage/v1/object/public/vocab-images/';
const tableFor = { noun:'nouns', verb:'verbs', adjective:'adjectives', phonics:'phonics', preposition:'prepositions' };
const sql = value => value == null ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`;
const arr = values => `ARRAY[${values.map(sql).join(',')}]::text[]`;
const xml = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const keys = new Set(); const assets = []; const inserts = []; const imageRows = []; let imageId = 8100000000;
for (const record of plan.records) {
  if (!tableFor[record.type] || !/^[0-9a-f-]{36}$/.test(record.id)) throw new Error('Invalid reviewed record');
  const key = `${record.type}:${record.id}`; if (keys.has(key)) throw new Error('Duplicate reviewed record'); keys.add(key);
  if (record.existingStagingId) continue;
  const slug = record.word.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'word';
  const stem = `${record.type}-${slug}-${record.id.slice(0,8)}`;
  // Cat is deliberately outside fixtures/ so the existing derivative fallback can be tested.
  const prefix = record.word.toLowerCase() === plan.missingDerivativeWord && record.type === 'noun'
    ? 'staging-flashcards-fallback/v1' : 'fixtures/flashcards-modernisation/v1';
  const kinds = plan.variants[record.word.toLowerCase()] ?? ['default'];
  let primary = '';
  for (const kind of kinds) {
    const number = kind === 'default' ? 1 : kind === 'premium' ? 2 : 3;
    const path = `${prefix}/${stem}_${number}.png`; if (!primary) primary = path;
    const file = `${stem}_${number}.png`; const color = kind === 'premium' ? '#f3e1bd' : kind === 'alternate' ? '#dceafa' : '#e2f2e1';
    const label = xml(record.word.length > 32 ? record.word.slice(0,32) : record.word);
    const source = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><rect width="480" height="480" rx="30" fill="${color}"/><circle cx="240" cy="180" r="95" fill="#b5d7b2"/><path d="M190 210l50-75 50 75z" fill="#548963"/><text x="240" y="340" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#23462a">${label}</text><text x="240" y="432" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#4c6c50">SYNTHETIC STAGING FIXTURE${kind === 'premium' ? ' · PREMIUM' : ''}</text></svg>`;
    const bytes = await sharp(Buffer.from(source)).png().toBuffer(); await writeFile(join(assetDir,file),bytes);
    assets.push({file,path,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,kind});
    imageRows.push({id:++imageId,lemma:record.word,category:record.type,path,kind,nounId:record.type === 'noun' ? record.id : null});
  }
  const image = origin + primary;
  if (record.type === 'noun') {
    const countability = ['rice','milk','bread'].includes(record.word.toLowerCase()) ? 'uncount' : 'count';
    inserts.push(`INSERT INTO public.nouns (id,lemma,countability,themes,image_id) VALUES (${sql(record.id)}::uuid,${sql(record.word)},${sql(countability)},${arr(record.themes)},${sql(image)});`);
  } else if (record.type === 'phonics') {
    inserts.push(`INSERT INTO public.phonics (id,lemma,theme,image_id) VALUES (${sql(record.id)}::uuid,${sql(record.word)},${sql(record.theme)},${sql(image)});`);
  } else if (record.type === 'preposition') {
    const category = ['place','movement','time'].includes(record.themes?.[0]) ? record.themes[0] : 'other';
    inserts.push(`INSERT INTO public.prepositions (id,lemma,category,themes,image_id) VALUES (${sql(record.id)}::uuid,${sql(record.word)},${sql(category)},${arr(record.themes)},${sql(image)});`);
  } else {
    inserts.push(`INSERT INTO public.${tableFor[record.type]} (id,lemma,themes,image_id) VALUES (${sql(record.id)}::uuid,${sql(record.word)},${arr(record.themes)},${sql(image)});`);
  }
}
for (const row of imageRows) inserts.push(`INSERT INTO public.vocab_images (id,lemma,category,image_path,variant,is_default,is_premium,noun_id) VALUES (${row.id},${sql(row.lemma)},${sql(row.category)},${sql(row.path)},${sql(row.kind)},${row.kind === 'default'},${row.kind === 'premium'},${row.nounId ? `${sql(row.nounId)}::uuid` : 'NULL'});`);
const reviewSql = `-- REVIEW ONLY: this file intentionally aborts and cannot seed any database.\n-- Confirm staging project, a restorable backup, collisions and uploaded asset hashes before preparing a target-locked application procedure.\nBEGIN;\nDO $$ BEGIN RAISE EXCEPTION 'REVIEW ONLY: no fixture data may be applied from this file'; END $$;\n${inserts.join('\n')}\nROLLBACK;\n`;
await writeFile(join(root,'metadata-review-only.sql'),reviewSql);
await writeFile(join(root,'asset-manifest.json'),JSON.stringify({stagingProjectRef:plan.stagingProjectRef,assets},null,2)+'\n');
await writeFile(join(root,'fixture-plan.json'),JSON.stringify(plan,null,2)+'\n');
console.log(JSON.stringify({reviewDirectory:root,existingRecordsPreserved:plan.records.filter(x=>x.existingStagingId).length,newRecords:inserts.length-imageRows.length,newImageRows:imageRows.length,assets:assets.length,coverage:plan.coverage}));
