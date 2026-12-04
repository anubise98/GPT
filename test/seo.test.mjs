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
