import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {saveInsight,readInsights,insightSource} from '../insights.mjs';
import {handle} from '../handler.mjs';
function database(){const sql=new DatabaseSync(':memory:');return {prepare(query){let values=[];return {bind(...v){values=v;return this},async run(){return sql.prepare(query).run(...values)},async all(){return {results:sql.prepare(query).all(...values)}},async first(){return sql.prepare(query).get(...values)}}},async batch(statements){return Promise.all(statements.map(s=>s.run()))}}}
const req=new Request('https://shop.example/api/insights',{headers:{'User-Agent':'iPhone Mobile'}});
const catalog={sections:[{id:'fabric',images:[{src:'/media/fabric.png'}]}]};
test('insights aggregate counts in SQLite and filter dates without storing personal referrers',async()=>{
 const db=database(),now=Date.UTC(2026,11,6);
 for(let i=0;i<2;i++)assert.equal(await saveInsight(db,{kind:'contact',target:'line'},req,catalog,now),true);
 await saveInsight(db,{kind:'category',target:'fabric'},req,catalog,now);
 await saveInsight(db,{kind:'image',target:'/media/fabric.png'},req,catalog,now);
 await saveInsight(db,{kind:'visit',referrer:'https://www.google.com/search?q=private'},req,catalog,now);
 await saveInsight(db,{kind:'contact',target:'email'},req,catalog,now-40*86400000);
 assert.equal(await saveInsight(db,{kind:'image',target:'https://evil.example'},req,catalog,now),false);
 assert.equal(await saveInsight(db,{kind:'contact',target:'arbitrary'},req,catalog,now),false);
 const stats=await readInsights(db,30,now);
 assert.equal(stats.rows.find(r=>r.target==='line').count,2);
 assert.ok(stats.rows.some(r=>r.kind==='device'&&r.target==='mobile'));
 assert.ok(stats.rows.some(r=>r.kind==='source'&&r.target==='google'));
 assert.ok(!stats.rows.some(r=>r.target==='email'));
 assert.ok(!JSON.stringify(stats).includes('private'));
 assert.ok((await readInsights(db,90,now)).rows.some(r=>r.target==='email'));
 assert.equal(insightSource('https://google.com.evil.test','https://shop.example'),'other');
 assert.equal(insightSource('https://shop.example/admin','https://shop.example'),'direct');
});
test('public insight endpoint rejects foreign origins, malformed and oversized bodies; reports remain private',async()=>{
 const db=database();const bucket={list:async()=>({objects:[]}),get:async()=>null,put:async()=>{}};
 const send=(body,origin='https://shop.example')=>handle(new Request('https://shop.example/api/insights',{method:'POST',headers:{Origin:origin},body}),bucket,()=>new Response(''),{db});
 assert.equal((await send(JSON.stringify({kind:'contact',target:'phone'}))).status,200);
 assert.equal((await send('{}','https://evil.example')).status,403);
 assert.equal((await send('{')).status,400);
 assert.equal((await send('x'.repeat(2049))).status,413);
 assert.equal((await handle(new Request('https://shop.example/api/analytics'),bucket,()=>new Response(''),{db})).status,401);
});
test('dashboard loads default range and renders four insights tabs',async()=>{
 class Node{constructor(text){this.textContent=text;this.children=[];this.dataset={};this.style={}}append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}setAttribute(){} }
 const panel=new Node();let url;
 const c={current:0,previous:0,diff:0,pct:0};
 const stats={base:0,recordedTotal:0,total:0,compare:{daily:c,weekly:c,monthly:c,yearly:c},series:{daily:[]},insights:{available:true,days:30,rows:[]}};
 const context={panel,el:(tag,text)=>new Node(text),btn:(label,fn)=>{const n=new Node(label);n.onclick=fn;return n},fetch:async u=>{url=u;return {ok:true,json:async()=>stats}},data:{sections:[]},$:()=>new Node(),photo:()=>new Node()};
 const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 vm.runInNewContext(source.slice(source.indexOf('function renderInsights('),source.indexOf('function contrastInk('))+';dashboardPanel();',context);
 await new Promise(r=>setImmediate(r));
 assert.equal(url,'/api/analytics?days=30');
 const all=[];function walk(n){all.push(n);for(const child of n.children||[])walk(child)}walk(panel);
 assert.equal(all.filter(n=>n.dataset?.kind).length,4);
 const range=all.find(n=>n.onchange);range.value='7';range.onchange();await new Promise(r=>setImmediate(r));assert.equal(url,'/api/analytics?days=7');
});
