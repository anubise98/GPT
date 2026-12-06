import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {handle,purgeExpired} from '../handler.mjs';
import {defaultSeo,validateSeo} from '../seo.mjs';
const origin='https://store.example',owner={userId:'owner',owner:'owner@example.test',email:'owner@example.test'};
async function setup(){
 const data=new Map();
 const bucket={list:async({prefix})=>({objects:[...data.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),get:async key=>data.has(key)?{json:async()=>JSON.parse(data.get(key))}:null,put:async(k,v)=>{data.set(k,v);return {key:k}},delete:async keys=>{for(const k of Array.isArray(keys)?keys:[keys])data.delete(k)}};
 const template=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
 const call=(path,body,context=owner,headers={})=>handle(new Request(origin+path,body===undefined?{headers}:{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)}),bucket,p=>new Response(p==='/index.html'?template:p,{headers:{'Content-Type':'text/html'}}),context);
 return {call,bucket,data};
}
test('legacy stores default to preparation mode without overriding their title',async()=>{
 const {call}=await setup(),catalog=await(await call('/api/catalog')).json(),page=await(await call('/')).text();
 assert.deepEqual(catalog.seo,defaultSeo);
 assert.ok(!page.includes('name="description"'));assert.ok(!page.includes('{{seoHead}}'));
 assert.equal((await call('/sitemap.xml')).status,404);
});
test('saving prepared SEO persists and audits without publishing metadata',async()=>{
 const {call}=await setup(),config={...defaultSeo,title:'Draft SEO',description:'draft detail',siteUrl:'https://new.example/'};
 assert.equal((await call('/api/seo',config)).status,201);
 const loaded=await(await call('/api/catalog')).json();assert.equal(loaded.seo.siteUrl,'https://new.example');
 const page=await(await call('/')).text();assert.ok(!page.includes('<title>Draft SEO</title>'));assert.ok(!page.includes('rel="canonical"'));
 assert.equal((await(await call('/api/history')).json())[0].action,'seo');
});
test('active SEO is server rendered and safely escaped, including share metadata',async()=>{
 const {call}=await setup(),title='เสื้อเชิ้ต <script>alert(1)</script>',description='งานผ้า "คุณภาพ" & ปักโลโก้';
 assert.equal((await call('/api/seo',{...defaultSeo,enabled:true,title,description,siteUrl:'https://new.example',siteName:'ร้านเสื้อ',shareImage:'/assets/0.jpg',shareImageAlt:'เสื้อสีฟ้า',verification:'google_test-123'})).status,201);
 const page=await(await call('/')).text();
 assert.ok(page.includes('<title>เสื้อเชิ้ต &lt;script&gt;alert(1)&lt;/script&gt;</title>'));
 assert.ok(page.includes('content="งานผ้า &quot;คุณภาพ&quot; &amp; ปักโลโก้"'));
 assert.ok(page.includes('<link rel="canonical" href="https://new.example/">'));
 assert.ok(page.includes('property="og:image" content="https://new.example/assets/0.jpg"'));
 assert.ok(page.includes('name="google-site-verification" content="google_test-123"'));
 assert.ok(!page.includes('<script>alert(1)</script>'));
 const xml=await(await call('/sitemap.xml')).text();assert.equal((xml.match(/<loc>/g)||[]).length,1);assert.ok(!xml.includes('/admin'));assert.ok(xml.includes('https://new.example/'));
 assert.ok((await(await call('/robots.txt')).text()).includes('Sitemap: https://new.example/sitemap.xml'));
});
test('noindex remains crawlable and removes sitemap discovery; preparation mode restores defaults',async()=>{
 const {call}=await setup();
 await call('/api/seo',{...defaultSeo,enabled:true,allowIndexing:false,siteUrl:origin});
 assert.ok((await(await call('/')).text()).includes('content="noindex, follow"'));
 assert.equal((await call('/sitemap.xml')).status,404);
 const robots=await(await call('/robots.txt')).text();assert.ok(!robots.includes('Disallow: /\n'));assert.ok(!robots.includes('Sitemap:'));
 await call('/api/seo',{...defaultSeo});
 assert.ok(!(await(await call('/')).text()).includes('name="robots"'));
});
test('SEO writes require an admin and same-origin requests',async()=>{
 const {call}=await setup();
 assert.equal((await call('/api/seo',defaultSeo,{})).status,401);
 assert.equal((await call('/api/seo',defaultSeo,{...owner,email:'viewer@example.test'})).status,403);
 assert.equal((await call('/api/seo',defaultSeo,owner,{Origin:'https://evil.example'})).status,403);
 for(const path of ['/admin','/manage','/login','/api/history'])assert.match((await call(path,undefined,{})).headers.get('X-Robots-Tag'),/noindex/);
});
test('invalid SEO URLs, HTML verification tags and malformed flags are rejected',async()=>{
 const {call}=await setup();
 for(const patch of [{siteUrl:'javascript:alert(1)'},{siteUrl:'https://example.com/admin'},{siteUrl:'https://user:password@example.com'},{siteUrl:'https://example.com/#x'},{shareImage:'data:text/html,bad'},{shareImage:'javascript:alert(1)'},{verification:'<meta name="google-site-verification">'},{enabled:'true'},{title:'a'.repeat(121)},{shareImage:'/media/missing.png'}]){
  assert.equal((await call('/api/seo',{...defaultSeo,...patch})).status,400);
 }
 assert.equal(validateSeo({...defaultSeo,siteUrl:'https://EXAMPLE.com/'}).siteUrl,'https://example.com');
});
test('SEO settings survive catalog checkpoint compaction',async()=>{
 const {call,bucket}=await setup();
 const config={...defaultSeo,title:'Saved title',enabled:true};
 await call('/api/seo',config);await purgeExpired(bucket);
 assert.deepEqual((await(await call('/api/catalog')).json()).seo,config);
});

test('seoHead renders escaped JSON-LD Organization, WebSite, and FAQPage when enabled and index.html includes Trust Strip and FAQ', async () => {
  const { seoHead, defaultFaqItems } = await import('../seo.mjs');
  const off = seoHead({ enabled: false }, { title: 'Shop', brand: 'Shop' }, 'https://www.shirtdd.com/');
  assert.equal(off.head, '');
  const on = seoHead({ enabled: true, title: 'SHIRT DEE DEE', description: 'รับตัดเสื้อเชิ้ต <script>', siteName: 'SHIRT DEE DEE', siteUrl: 'https://www.shirtdd.com', shareImage: '/media/test.jpeg', allowIndexing: true }, { title: 'Shop', brand: 'SHIRT DEE DEE' }, 'https://www.shirtdd.com/');
  assert.match(on.head, /<script type="application\/ld\+json">/);
  assert.ok(!on.head.includes('<script></script>'));
  const m = on.head.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
  assert.ok(m);
  const parsed = JSON.parse(m[1]);
  assert.equal(parsed['@context'], 'https://schema.org');
  assert.equal(parsed['@graph'].length, 3);
  assert.deepEqual(parsed['@graph'][0]['@type'], ['ClothingStore', 'Organization']);
  assert.equal(parsed['@graph'][1]['@type'], 'WebSite');
  assert.equal(parsed['@graph'][2]['@type'], 'FAQPage');
  assert.equal(parsed['@graph'][2].mainEntity.length, defaultFaqItems.length);
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /\{\{trustSection\}\}/);
  assert.match(html, /\{\{guideSection\}\}/);
});

test('Local SEO fields, social sameAs, custom FAQ, OfferCatalog, and SSR category summary render and validate properly', async () => {
  const { call } = await setup();
  const res = await call('/api/seo', {
    ...defaultSeo,
    enabled: true,
    allowIndexing: true,
    title: 'SHIRT DEE DEE | รับตัดเสื้อเชิ้ตยูนิฟอร์ม',
    description: 'รับตัดเสื้อเชิ้ตยูนิฟอร์ม เสื้อเชิ้ตพนักงานองค์กร เลือกผ้าได้กว่า 300 ลาย',
    siteName: 'SHIRT DEE DEE',
    siteUrl: 'https://www.shirtdd.com',
    phone: '081-234-5678',
    address: 'เขตจตุจักร กรุงเทพมหานคร 10900',
    openingHours: 'Mo-Sa 08:30-17:30',
    sameAs: 'https://line.me/R/ti/p/@shirtdd\nhttps://www.facebook.com/shirtdd',
    faq: [{ q: 'สั่งตัดขั้นต่ำกี่ตัว?', a: 'เริ่มต้น 20 ตัวขึ้นไป' }]
  });
  assert.equal(res.status, 201);
  const page = await (await call('/')).text();
  assert.ok(page.includes('<summary>สั่งตัดขั้นต่ำกี่ตัว?</summary><p>เริ่มต้น 20 ตัวขึ้นไป</p>'));
  assert.ok(page.includes('"ClothingStore"'));
  assert.ok(page.includes('"081-234-5678"'));
  assert.ok(page.includes('"OfferCatalog"'));
  assert.ok(page.includes('"https://line.me/R/ti/p/@shirtdd"'));
  assert.ok(page.includes('<section class="catalog"><div class="wrap"><h2>'));
  const robots = await (await call('/robots.txt')).text();
  assert.ok(robots.includes('Disallow: /admin'));
  const xml = await (await call('/sitemap.xml')).text();
  assert.match(xml, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.equal((await call('/api/seo', { ...defaultSeo, sameAs: 'http://insecure.example' })).status, 400);
});

test('Trust Strip and Order Guide render centered SVG/number markup and support custom edits and show/hide toggles', async () => {
  const { call } = await setup();
  const defPage = await (await call('/')).text();
  assert.match(defPage, /<i class="trust-icon"[^>]*><svg /);
  assert.match(defPage, /<b class="process-num">1<\/b>/);
  assert.equal((await call('/api/seo', {
    ...defaultSeo,
    showTrust: true,
    showGuide: true,
    trust: [{ title: 'งานด่วน 7 วัน', desc: 'ผลิตไวตามกำหนด' }],
    process: [{ title: 'ทักไลน์ส่งแบบ', desc: 'ประเมินราคาฟรี' }]
  })).status, 201);
  const customPage = await (await call('/')).text();
  assert.ok(customPage.includes('งานด่วน 7 วัน'));
  assert.ok(customPage.includes('ทักไลน์ส่งแบบ'));
  assert.equal((await call('/api/seo', { ...defaultSeo, showTrust: false, showGuide: false })).status, 201);
  const hiddenPage = await (await call('/')).text();
  assert.ok(!hiddenPage.includes('class="trust-strip"'));
  assert.ok(!hiddenPage.includes('id="order-guide"'));
});
