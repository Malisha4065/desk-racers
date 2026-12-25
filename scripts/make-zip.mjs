// Builds the public version and packs it into release/desk-racers-<version>.zip
// with index.html at the top level, ready for itch.io. Run: npm run zip
import { readFileSync, readdirSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { build } from 'vite';

// itch.io limits for browser games, checked on 2026-12-25:
// https://itch.io/docs/creators/html5
const LIMITS = { files: 1000, total: 500e6, single: 200e6, path: 240 };
const FIRST_DOWNLOAD = 50e6; // Our own target.

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
await build({ root, mode: 'release', logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } });

const all = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name))
  .map((full) => ({ name: relative(dist, full).split(sep).join('/'), data: readFileSync(full) }))
  .sort((a, b) => a.name.localeCompare(b.name));
// Models that the game code never mentions, such as style samples, stay out.
const code = all.filter((f) => f.name.endsWith('.js')).map((f) => f.data.toString()).join('\n');
const files = all.filter((f) => !f.name.startsWith('models/') || code.includes(basename(f.name)));
for (const f of all) if (!files.includes(f)) console.log(`left out (not used by the game yet): ${f.name}`);

const total = files.reduce((n, f) => n + f.data.length, 0);
const problems = [];
if (!files.some((f) => f.name === 'index.html')) problems.push('index.html is missing from the top level');
if (files.length > LIMITS.files) problems.push(`${files.length} files (limit ${LIMITS.files})`);
if (total > LIMITS.total) problems.push('more than 500 MB extracted');
for (const f of files) {
  if (f.data.length > LIMITS.single) problems.push(`${f.name} is over 200 MB`);
  if (f.name.length > LIMITS.path) problems.push(`${f.name} has too long a path`);
  if (/\.(html|css|js)$/.test(f.name) && /(?:src|href)="\/|url\(["']?\//.test(f.data.toString())) problems.push(`${f.name} uses an absolute path`);
}
if (problems.length) {
  console.error('Not packed:\n- ' + problems.join('\n- '));
  process.exit(1);
}

const chunks = [], index = [];
let offset = 0;
for (const { name, data } of files) {
  const packed = deflateRawSync(data, { level: 9 }), path = Buffer.from(name);
  // Fields shared by both zip headers: version, flags (UTF-8), deflate, fixed
  // time and date, checksum, sizes, name length, extra length.
  const info = Buffer.alloc(26);
  info.writeUInt16LE(20, 0);
  info.writeUInt16LE(0x0800, 2);
  info.writeUInt16LE(8, 4);
  info.writeUInt16LE(0, 6);
  info.writeUInt16LE(0x5c21, 8);
  info.writeUInt32LE(crc32(data), 10);
  info.writeUInt32LE(packed.length, 14);
  info.writeUInt32LE(data.length, 18);
  info.writeUInt16LE(path.length, 22);
  const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), info, path]);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(offset, 10);
  index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), info, tail, path]));
  chunks.push(local, packed);
  offset += local.length + packed.length;
}
const directory = Buffer.concat(index), end = Buffer.alloc(22);
end.write('PK\x05\x06', 0, 'latin1');
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);

mkdirSync(join(root, 'release'), { recursive: true });
const out = join(root, 'release', `desk-racers-${version}.zip`);
writeFileSync(out, Buffer.concat([...chunks, directory, end]));
const size = statSync(out).size;
console.log(`release/desk-racers-${version}.zip  ${(size / 1e6).toFixed(2)} MB, ${files.length} files, ${(total / 1e6).toFixed(2)} MB extracted`);
if (size > FIRST_DOWNLOAD) console.warn('Warning: over our 50 MB first download target.');
