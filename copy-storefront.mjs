import { mkdir, mkdtemp, rename, writeFile, stat } from 'node:fs/promises';
import { resolve, dirname, basename, join } from 'node:path';

const origin = 'https://formwork-shirt-studio.bas-phumin.chatgpt.site';
const destination = resolve(process.argv[2] || '../shirt-uniform-public');
try {
  await stat(destination);
  throw Error('Destination already exists. Choose a new folder: ' + destination);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

async function read(path, type) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(90000) });
      if (!response.ok) throw Error('HTTP ' + response.status + ' ' + path);
      const mime = response.headers.get('content-type')?.split(';')[0];
      if (type === 'json' && mime === 'application/json') return await response.json();
      if (type === 'image' && ['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length) return { mime, bytes };
      }
      throw Error('Unexpected content: ' + path);
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(done => setTimeout(done, attempt * 1000));
    }
  }
}

const catalog = await read('/api/catalog', 'json');
const images = new Set([
  ...catalog.sections.flatMap(section => section.images.map(image => image.src)),
  ...catalog.products.flatMap(product => product.images),
  ...catalog.slides.map(slide => slide.image),
]);
const uploads = [...images].filter(path => !/^\/assets\/[0-3]\.jpg$/.test(path));
if (uploads.some(path => !/^\/media\/[\w-]+\.(jpeg|png|webp)$/.test(path))) {
  throw Error('The catalog contains an unsupported image path.');
}
await mkdir(dirname(destination), {recursive:true});
const staging = await mkdtemp(join(dirname(destination), basename(destination) + '.partial-'));
for (const folder of ['media','previews','records']) await mkdir(join(staging, folder));
for (const [index, path] of uploads.entries()) {
  const name = basename(path);
  const original = await read(path, 'image');
  await writeFile(join(staging, 'media', name), original.bytes);
  const preview = await read(path + '?size=preview', 'image');
  if (preview.mime === 'image/webp') await writeFile(join(staging, 'previews', name + '.webp'), preview.bytes);
  console.log((index + 1) + '/' + uploads.length);
}
const snapshot = { kind:'state', catalog, trash:[], ledger:[] };
await writeFile(join(staging, 'records', '1-public~state'), JSON.stringify(snapshot));
await rename(staging, destination);
console.log('Public storefront copy ready: ' + destination);
