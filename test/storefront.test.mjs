import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../handler.mjs';

const emptyBucket = { list: async () => ({ objects: [] }) };
const asset = path => new Response(path);
const visit = path => handle(new Request('https://store.example' + path), emptyBucket, asset);


test('gallery previews retain originals, fall back for old uploads, and require an active image', async () => {
  const src='/media/fabric.png';
  const catalog=await (await visit('/api/catalog')).json();
  catalog.slides=[{id:'fabric',name:'Fabric',image:src}];
  const objects=new Map([
    ['records/1~state',{json:async()=>({kind:'state',catalog,trash:[],ledger:[]})}],
    ['media/fabric.png',{body:'original'}]
  ]);
  const bucket={list:async({prefix})=>({objects:[...objects.keys()].filter(key=>key.startsWith(prefix)).map(key=>({key}))}),get:async key=>objects.get(key)};
  const get=path=>handle(new Request('https://store.example'+path),bucket,asset);
  assert.equal(await (await get(src+'?size=preview')).text(),'original');
  objects.set('previews/fabric.png.webp',{body:'small'});
  const preview=await get(src+'?size=preview');
  assert.equal(preview.headers.get('Content-Type'),'image/webp');
  assert.equal(await preview.text(),'small');
  assert.equal(await (await get(src)).text(),'original');
  catalog.slides=[];
  objects.set('records/2~state',objects.get('records/1~state'));
  assert.equal((await get(src+'?size=preview')).status,404);
  assert.equal((await get('/api/preview-queue')).status,401);
});

test('an interrupted catalog request does not block another request',async()=>{
 const catalog=await (await visit('/api/catalog')).json();
 let signalStart,release;
 const started=new Promise(resolve=>{signalStart=resolve});
 const paused=new Promise(resolve=>{release=resolve});
 let reads=0;
 const bucket={
  list:async()=>({objects:[{key:'records/1~state'}]}),
  get:async key=>{
   if(key.startsWith('indexes/')){
    if(++reads===1){signalStart();await paused;throw Error('request ended')}
    return null
   }
   return {json:async()=>({kind:'state',catalog,trash:[],ledger:[]})}
  }
 };
 const get=()=>handle(new Request('https://store.example/api/catalog'),bucket,asset);
 const first=assert.rejects(get(),/request ended/);
 await started;
 try{const result=await Promise.race([get(),new Promise((_,reject)=>{setTimeout(()=>reject(Error('shared pending request')),1500).unref()})]);assert.equal(result.status,200)}
 finally{release();await first}
 assert.equal((await get()).status,200);
 assert.equal(reads,2)
});

test('a fresh store exposes its starter catalog', async () => {
  const response = await visit('/api/catalog');
  assert.equal(response.status, 200);
  const catalog = await response.json();
  assert.ok(catalog.products.length > 0);
  for (const product of catalog.products) {
    assert.ok(catalog.categories.includes(product.category));
    assert.ok(product.images.length > 0);
  }
});

test('both admin entry points show the login page to a guest', async () => {
  for (const path of ['/admin', '/manage']) {
    const response = await visit(path);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '/login.html');
  }
});

test('quote requests and edit history are private', async () => {
  for (const path of ['/api/requests', '/api/history']) {
    assert.equal((await visit(path)).status, 401);
  }
});

test('collection headings survive saved snapshots and legacy snapshots receive defaults', async () => {
  const initial = await (await visit('/api/catalog')).json();
  for (const saved of [
    {...initial, collection: {eyebrow: '', title: 'Updated collection', allLabel: 'View all'}},
    Object.fromEntries(Object.entries(initial).filter(([key]) => key !== 'collection')),
  ]) {
    const bucket = {
      list: async () => ({objects: [{key: 'records/1~state'}]}),
      get: async () => ({json: async () => ({kind: 'state', catalog: saved, trash: [], ledger: []})}),
    };
    const response = await handle(new Request('https://store.example/api/catalog'), bucket, asset);
    const catalog = await response.json();
    assert.deepEqual(catalog.collection, saved.collection || initial.collection);
  }
});

test('collection changes require authentication', async () => {
  const response = await handle(new Request('https://store.example/api/collection', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify({eyebrow: '', title: 'Changed', allLabel: 'All'}),
  }), emptyBucket, asset);
  assert.equal(response.status, 401);
});

test('mobile display settings validate ranges, persist, and render responsive hero variables', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const post = (body, ctx = owner) => handle(new Request('https://store.example/api/mobile-display', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify(body),
  }), bucket, asset, ctx);

  assert.equal((await post({sizes: {eyebrow: 90, title: 75, description: 95, button: 100}, slideHome: 90, columns: 2}, {})).status, 401);
  assert.equal((await post({sizes: {eyebrow: 10, title: 75, description: 95, button: 100}, slideHome: 90, columns: 2})).status, 400);
  assert.equal((await post({sizes: {eyebrow: 90, title: 75, description: 95, button: 100}, slideHome: 90, columns: 3})).status, 400);
  assert.equal((await post({sizes: {eyebrow: 90, title: 75, description: 95, button: 100}, slideHome: 90, columns: 2, navFontSize: 40})).status, 400);
  assert.equal((await post({sizes: {eyebrow: 90, title: 75, description: 95, button: 100}, slideHome: 90, columns: 2, brandFontSize: 300})).status, 400);

  const saved = await post({sizes: {eyebrow: 110, title: 72, description: 95, button: 100}, slideHome: 85, columns: 1, navSingleLine: true, navInlineBrand: true, navFontSize: 75, brandFontSize: 80});
  assert.equal(saved.status, 201);

  const catalog = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  assert.deepEqual(catalog.mobile, {sizes: {eyebrow: 110, title: 72, description: 95, button: 100}, slideHome: 85, columns: 1, navSingleLine: true, navInlineBrand: true, navFontSize: 75, brandFontSize: 80});

  const html = await (await handle(new Request('https://store.example/'), bucket, async p => new Response(p === '/index.html' ? '{{hero}}' : p))).text();
  assert.match(html, /--fs-desktop:100%;--fs-mobile:110%/);
  assert.match(html, /--fs-desktop:100%;--fs-mobile:72%/);
});

test('section photo reordering preserves metadata and rejects mismatched image sets', async () => {
  const initial = await (await visit('/api/catalog')).json();
  const portfolio = initial.sections.find(s => s.id === 'portfolio');
  portfolio.images = [
    {src: '/media/a.jpeg', caption: 'A', detail: 'Detail A'},
    {src: '/media/b.jpeg', caption: 'B', detail: 'Detail B'},
    {src: '/media/c.jpeg', caption: 'C', detail: 'Detail C'},
  ];
  const objects = new Map([
    ['records/1-public~state', {json: async () => ({kind: 'state', catalog: initial, trash: [], ledger: []})}],
  ]);
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const reorder = (body, ctx = owner) => handle(new Request('https://store.example/api/section-photo-order', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify(body),
  }), bucket, asset, ctx);

  assert.equal((await reorder({id: 'portfolio', images: ['/media/c.jpeg', '/media/a.jpeg', '/media/b.jpeg']}, {})).status, 401);
  assert.equal((await reorder({id: 'portfolio', images: ['/media/c.jpeg', '/media/a.jpeg']})).status, 409);
  assert.equal((await reorder({id: 'portfolio', images: ['/media/c.jpeg', '/media/c.jpeg', '/media/b.jpeg']})).status, 409);

  const ok = await reorder({id: 'portfolio', images: ['/media/c.jpeg', '/media/a.jpeg', '/media/b.jpeg']});
  assert.equal(ok.status, 201);

  const updated = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  const imgs = updated.sections.find(s => s.id === 'portfolio').images;
  assert.deepEqual(imgs, [
    {src: '/media/c.jpeg', caption: 'C', detail: 'Detail C'},
    {src: '/media/a.jpeg', caption: 'A', detail: 'Detail A'},
    {src: '/media/b.jpeg', caption: 'B', detail: 'Detail B'},
  ]);
});

test('section content validates and persists Google Maps embeds and LINE Official settings', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const saveContent = body => handle(new Request('https://store.example/api/section-content', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify(body),
  }), bucket, asset, owner);

  const starter = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  const targetId = starter.sections[0].id;

  const badMap = await saveContent({id: targetId, layout: 'text', text: 'โทร', extras: {mapUrl: 'https://evil.example/maps'}});
  assert.equal(badMap.status, 400);
  const badLine = await saveContent({id: targetId, layout: 'text', text: 'โทร', extras: {lineUrl: 'https://evil.example/line'}});
  assert.equal(badLine.status, 400);

  const saved = await saveContent({
    id: targetId,
    layout: 'text',
    text: 'ติดต่อร้าน',
    extras: {
      mapUrl: '<iframe src="https://www.google.com/maps/embed?pb=!1m18&amp;q=test"></iframe>',
      mapTitle: 'แผนที่ร้าน',
      lineId: '@shirtuniform',
      lineUrl: 'https://lin.ee/shirtuniform',
      lineLabel: 'แอดไลน์ร้าน',
      position: 'top',
      layout: 'side-reverse',
    },
  });
  assert.equal(saved.status, 201);

  const catalog = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  const section = catalog.sections.find(s => s.id === targetId);
  assert.deepEqual(section.extras, {
    mapUrl: 'https://www.google.com/maps/embed?pb=!1m18&q=test',
    mapTitle: 'แผนที่ร้าน',
    lineQr: '',
    textQr: '',
    textQrLabel: '',
    lineId: '@shirtuniform',
    lineUrl: 'https://lin.ee/shirtuniform',
    lineLabel: 'แอดไลน์ร้าน',
    position: 'top',
    layout: 'side-reverse',
  });
});

test('hero supports bold/normal weights, expanded font sizes, and brand logo/favicon upload', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  const form = new FormData();
  form.append('metadata', JSON.stringify({
    brand: 'ตัดเสื้อเชิ้ต',logoWidth:240,logoMobileWidth:160,
    eyebrow: 'UNIFORM',
    title: 'เสื้อเชิ้ต',
    description: 'สั่งตัดครบวงจร',
    button: 'ดูผลงาน',
    sizes: {eyebrow: 120, title: 260, description: 140, button: 110},
    weights: {eyebrow: 'bold', title: 'bold', description: 'normal', button: 'bold'},
  }));
  form.append('image', new Blob([png], {type: 'image/png'}), 'logo.png');

  const saved = await handle(new Request('https://store.example/api/hero', {
    method: 'POST',
    headers: {Origin: 'https://store.example'},
    body: form,
  }), bucket, asset, owner);
  assert.equal(saved.status, 201);

  const catalog = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  assert.equal(catalog.hero.brand, 'ตัดเสื้อเชิ้ต');
  assert.match(catalog.hero.logo, /^\/media\/.+\.png$/);
  assert.equal(catalog.hero.logoWidth,240);assert.equal(catalog.hero.logoMobileWidth,160);
  assert.equal(catalog.hero.sizes.title, 260);
  assert.equal(catalog.hero.weights.title, 'bold');

  const html = await (await handle(new Request('https://store.example/'), bucket, async p => new Response(p === '/index.html' ? '{{favicon}}{{brandLogo}}{{hero}}{{visitorCount}}' : p))).text();
  assert.match(html, /rel="icon" href="\/assets\/favicon-default\.svg"/);
  assert.match(html, /class="brand-logo" src="\/media\/.+\.png"/);
  assert.match(html,/--logo-width:240px;--logo-mobile-width:160px/);
  assert.match(html, /--fs-desktop:260%;--fs-mobile:260%;--fw:700/);
  assert.match(html, /81,500/);
});

test('visitor counter starts at 81,500 and admin analytics returns daily/weekly/monthly/yearly comparisons', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};

  const guestAnalytics = await handle(new Request('https://store.example/api/analytics'), bucket, asset, {});
  assert.equal(guestAnalytics.status, 401);

  const visit1 = await handle(new Request('https://store.example/api/visit', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: '{}',
  }), bucket, asset);
  assert.equal(visit1.status, 200);
  assert.equal((await visit1.json()).total, 81501);

  const visit2 = await handle(new Request('https://store.example/api/visit', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: '{}',
  }), bucket, asset);
  assert.equal((await visit2.json()).total, 81502);

  const statsRes = await handle(new Request('https://store.example/api/analytics'), bucket, asset, owner);
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  assert.equal(stats.base, 81500);
  assert.equal(stats.recordedTotal, 2);
  assert.equal(stats.total, 81502);
  assert.equal(stats.compare.daily.current, 2);
  assert.equal(stats.compare.weekly.current, 2);
  assert.equal(stats.compare.monthly.current, 2);
  assert.equal(stats.compare.yearly.current, 2);
  assert.equal(stats.series.daily.length, 14);
  assert.equal(stats.series.weekly.length, 8);
  assert.equal(stats.series.monthly.length, 12);
  assert.ok(stats.series.yearly.length >= 2);
});

test('slide reordering persists order and rejects mismatched slide IDs', async () => {
  const initial = await (await handle(new Request('https://store.example/api/catalog'), {
    list: async () => ({objects: []}),
    get: async () => null,
  }, asset)).json();
  initial.slides = [
    {id: 'sl-1', name: 'Slide 1', detail: '', image: '/media/s1.jpeg'},
    {id: 'sl-2', name: 'Slide 2', detail: '', image: '/media/s2.jpeg'},
    {id: 'sl-3', name: 'Slide 3', detail: '', image: '/media/s3.jpeg'},
  ];
  const objects = new Map([
    ['records/1-public~state', {json: async () => ({kind: 'state', catalog: initial, trash: [], ledger: []})}],
  ]);
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const reorder = ids => handle(new Request('https://store.example/api/slide-order', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify({ids}),
  }), bucket, asset, owner);

  assert.equal((await reorder(['sl-1', 'sl-2'])).status, 409);
  assert.equal((await reorder(['sl-3', 'sl-1', 'sl-2'])).status, 201);

  const updated = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  assert.deepEqual(updated.slides.map(s => s.id), ['sl-3', 'sl-1', 'sl-2']);
});

test('theme settings validate Thai fonts and hex colors, persist, and render SSR variables', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const postTheme = body => handle(new Request('https://store.example/api/theme', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify(body),
  }), bucket, asset, owner);

  const valid = {preset: 'navy', font: 'Prompt', bg: '#f6f8fb', heroBg: '#e3eaf4', heroEnd: '#d2deee', surface: '#ffffff', primary: '#17345c', primaryInk: '#ffffff', ink: '#10243e', border: '#c5d2e3'};
  assert.equal((await postTheme({...valid, font: 'EvilFont'})).status, 400);
  assert.equal((await postTheme({...valid, bg: 'red'})).status, 400);
  assert.equal((await postTheme(valid)).status, 201);

  const catalog = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  assert.deepEqual(catalog.theme, {...valid,menuIntensity:100,submenuIntensity:100});
  for(const value of [-1,101,1.5,'50',null]){
    assert.equal((await postTheme({...valid,menuIntensity:value})).status,400);
    assert.equal((await postTheme({...valid,submenuIntensity:value})).status,400);
  }
  assert.equal((await postTheme({...valid,menuIntensity:0,submenuIntensity:100})).status,201);
  const saved=await (await handle(new Request('https://store.example/api/catalog'),bucket,asset)).json();
  assert.equal(saved.theme.menuIntensity,0);
  assert.equal(saved.theme.submenuIntensity,100);
  const menuPage=await (await handle(new Request('https://store.example/'),bucket,async()=>new Response('{{themeStyle}}'))).text();
  assert.match(menuPage,/--menu-bg:#ffffff;--menu-ink:#111820;--submenu-bg:#17345c;--submenu-ink:#ffffff/);
  assert.equal((await postTheme(valid)).status,201);
  const preserved=await (await handle(new Request('https://store.example/api/catalog'),bucket,asset)).json();
  assert.equal(preserved.theme.menuIntensity,0);

  const html = await (await handle(new Request('https://store.example/'), bucket, async p => new Response(p === '/index.html' ? '{{fontUrl}}{{themeStyle}}' : p))).text();
  assert.match(html, /family=Prompt:wght@400;500;600;700/);
  assert.match(html, /--bg:#f6f8fb;--hero-bg:#e3eaf4/);
});

test('slide-sizes supports portrait/landscape orientation, custom width/height, fit mode, and validation', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const postSizes = body => handle(new Request('https://store.example/api/slide-sizes', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify(body),
  }), bucket, asset, owner);

  assert.equal((await postSizes({home: 100, galleries: 100, orientation: 'portrait', width: 80, height: 280})).status, 400);
  assert.equal((await postSizes({home: 100, galleries: 100, orientation: 'diagonal', width: 210, height: 280})).status, 400);
  assert.equal((await postSizes({home: 100, galleries: 100, orientation: 'portrait', width: 210, height: 320, fit: 'stretch'})).status, 400);
  assert.equal((await postSizes({home: 115, galleries: 105, orientation: 'portrait', width: 210, height: 320, fit: 'contain'})).status, 201);

  const catalog = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  assert.deepEqual(catalog.slideSizes, {home: 115, galleries: 105, orientation: 'portrait', width: 210, height: 320, fit: 'contain'});

  // Partial update without width/height/fit preserves previously saved dimensions
  assert.equal((await postSizes({home: 120, galleries: 100})).status, 201);
  const afterPartial = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  assert.deepEqual(afterPartial.slideSizes, {home: 120, galleries: 100, orientation: 'portrait', width: 210, height: 320, fit: 'contain'});
});

test('section-content validates and persists titleSize and textSize for sections and submenus', async () => {
  const objects = new Map();
  const bucket = {
    list: async ({prefix}) => ({objects: [...objects.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key}))}),
    get: async key => objects.get(key) || null,
    put: async (key, data) => { objects.set(key, {body: data, json: async () => JSON.parse(data)}); },
  };
  const owner = {userId: 'owner-1', email: 'owner@example.com', owner: 'owner@example.com'};
  const starter = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  const secId = starter.sections[0].id;
  const postContent = body => handle(new Request('https://store.example/api/section-content', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://store.example'},
    body: JSON.stringify(body),
  }), bucket, asset, owner);

  assert.equal((await postContent({id: secId, layout: 'both', text: 'รายละเอียด', titleSize: 20, textSize: 120})).status, 400);
  assert.equal((await postContent({id: secId, layout: 'both', text: 'รายละเอียด', titleSize: 120, textSize: 300})).status, 400);
  assert.equal((await postContent({id: secId, layout: 'both', text: 'รายละเอียด', titleSize: 130, textSize: 115, textWeight: 'bold'})).status, 201);

  const updated = await (await handle(new Request('https://store.example/api/catalog'), bucket, asset)).json();
  const sec = updated.sections.find(s => s.id === secId);
  assert.equal(sec.titleSize, 130);
  assert.equal(sec.textSize, 115);
  assert.equal(sec.textWeight, 'bold');
});

test('dropdown items highlight with theme primary on hover and admin shows live font-size preview', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /#menuLinks \.top-submenu a:is\(:hover,:focus-visible,:active\)[^{]*\{background:var\(--submenu-bg,var\(--primary,#163444\)\);color:var\(--submenu-ink,#fff\)\}/);
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /font-size-preview/);
  assert.match(app, /function syncFontPreview\(\)/);
  const ws = await readFile(new URL('../workspace.html', import.meta.url), 'utf8');
  assert.match(ws, /\.fp-title\{[^}]*var\(--sec-title-scale,1\)/);
});

test('local accounts record createdAt/updatedAt; storefront SSR tracks visits; admin shows user table', async () => {
  const { writeAccount } = await import('../accounts.mjs');
  const store = new Map();
  const bucket = { get: async k => store.has(k) ? { json: async () => JSON.parse(store.get(k)) } : null, put: async (k, v) => { store.set(k, v); return {}; } };
  assert.equal(await writeAccount(bucket, { create: true, username: 'staff1', password: 'x'.repeat(12), role: 'viewer' }), '');
  const first = JSON.parse(store.get('accounts/staff1'));
  assert.ok(first.createdAt > 0 && first.updatedAt > 0);
  await new Promise(r => setTimeout(r, 5));
  assert.equal(await writeAccount(bucket, { username: 'staff1', role: 'admin' }), '');
  const second = JSON.parse(store.get('accounts/staff1'));
  assert.equal(second.createdAt, first.createdAt);
  assert.ok(second.updatedAt > first.updatedAt);
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /renderSections\(\);trackVisit\(\)\}else await refresh\(\)/);
  assert.match(app, /user-table/);
});

test('security: anti-clickjacking/HSTS headers, visit dedupe per IP, inquiry rate limit', async () => {
  const store = new Map();
  const bucket = {
    list: async () => ({ objects: [] }),
    get: async k => store.has(k) ? { json: async () => JSON.parse(store.get(k)), text: async () => store.get(k) } : null,
    put: async (k, v) => { store.set(k, typeof v === 'string' ? v : String(v)); return {}; },
    delete: async k => { store.delete(k); }
  };
  const origin = 'https://store.example';
  const post = (path, body) => handle(new Request(origin + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), bucket, asset, { ip: '203.0.113.7' });
  const a = await (await post('/api/visit', {})).json();
  const b = await (await post('/api/visit', {})).json();
  assert.equal(a.total, 81501);
  assert.equal(b.total, 81501);
  assert.equal(b.deduped, true);
  const body = { items: 'เสื้อ', org: 'ACME', contact: '0800000000', quantity: 10 };
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/inquiry', body)).status, 200);
  assert.equal((await post('/api/inquiry', body)).status, 429);
  const page = await handle(new Request(origin + '/'), bucket, async () => new Response('<html>{{visitorCount}}</html>'), {});
  assert.equal(page.headers.get('X-Frame-Options'), 'DENY');
  assert.match(page.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.match(page.headers.get('Strict-Transport-Security'), /max-age=31536000/);
});

test('security panel API logs unauthorized access, forbidden origin, rate limits, and returns report to admin', async () => {
  const store = new Map();
  const bucket = {
    list: async ({ prefix = '' } = {}) => ({
      objects: [...store.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key }))
    }),
    get: async k => store.has(k) ? { json: async () => JSON.parse(store.get(k)), text: async () => store.get(k) } : null,
    put: async (k, v) => { store.set(k, typeof v === 'string' ? v : String(v)); return {}; },
    delete: async k => { store.delete(k); }
  };
  const origin = 'https://store.example';
  const unauth = await handle(new Request(origin + '/api/security'), bucket, asset, { ip: '198.51.100.10', country: 'TH' });
  assert.equal(unauth.status, 401);
  const cross = await handle(new Request(origin + '/api/visit', { method: 'POST', headers: { Origin: 'https://evil.example' } }), bucket, asset, { ip: '198.51.100.11', country: 'US' });
  assert.equal(cross.status, 403);
  const body = { items: 'เสื้อ', org: 'ACME', contact: '0800000000', quantity: 10 };
  for (let i = 0; i < 6; i++) {
    await handle(new Request(origin + '/api/inquiry', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), bucket, asset, { ip: '198.51.100.12', country: 'TH' });
  }
  const reportRes = await handle(new Request(origin + '/api/security?days=7'), bucket, asset, { owner: 'owner@example.com', email: 'owner@example.com', userId: 'u1' });
  assert.equal(reportRes.status, 200);
  const report = await reportRes.json();
  assert.equal(report.cloudflare.configured, false);
  assert.equal(report.summary.total, 3);
  assert.equal(report.summary.rateLimited, 1);
  assert.equal(report.summary.unauthorized, 2);
  assert.ok(report.events.some(e => e.type === 'unauthorized_admin' && e.ip === '198.51.100.10'));
  assert.ok(report.events.some(e => e.type === 'forbidden_origin' && e.ip === '198.51.100.11'));
  assert.ok(report.events.some(e => e.type === 'inquiry_rate_limited' && e.ip === '198.51.100.12'));
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /\['security','Security'\]/);
  assert.match(app, /function securityPanel\(\)/);
});

test('security Cloudflare API returns detailed error message and hint on HTTP 400 auth failure', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, errors: [{ code: 9106, message: 'Authentication failed (status: 400)' }] }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  try {
    const res = await handle(new Request('https://store.example/api/security?days=7'), emptyBucket, asset, {
      owner: 'owner@example.com', email: 'owner@example.com', userId: 'u1',
      cfToken: ' bad-token \n', cfZoneId: 'cc4c12e49468ad4371cc4148b6e75913'
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.cloudflare.configured, true);
    assert.match(body.cloudflare.error, /HTTP 400 \(code 9106\): Authentication failed/);
    assert.match(body.cloudflare.error, /CF_API_TOKEN/);
  } finally {
    globalThis.fetch = origFetch;
  }
});
