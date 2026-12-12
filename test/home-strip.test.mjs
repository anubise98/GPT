import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handle,purgeExpired} from '../handler.mjs';

function shop(){
 const owner={userId:'owner',email:'owner@example.com',owner:'owner@example.com'};
 const origin='https://shop.example';
 const files=new Map();
 const bucket={
  list:async({prefix})=>({objects:[...files.keys()].filter(k=>k.startsWith(prefix)).sort().map(key=>({key}))}),
  get:async key=>files.has(key)?{body:files.get(key),json:()=>JSON.parse(files.get(key))}:null,
  put:async(key,value)=>files.set(key,value),delete:async key=>files.delete(key)
 };
 const assets=async()=>new Response(readFileSync(new URL('../index.html',import.meta.url)));
 async function request(path,body,actor=owner,from=origin){
  const headers={Origin:from};
  if(body){
   if(!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
  }
  return handle(new Request(origin+path,{method:body?'POST':'GET',body,headers}),bucket,assets,actor)
 }
 const load=async()=> (await request('/api/strip-settings')).json();
 const catalog=async()=> (await request('/api/catalog',undefined,{})).json();
 const save=(data,...rest)=>request('/api/strip-settings',data,...rest);
 async function upload(name){
  const form=new FormData();
  form.append('metadata',JSON.stringify({name,detail:'cotton'}));
  form.append('image',new Blob([readFileSync(new URL('../assets/1.jpg',import.meta.url))],{type:'image/jpeg'}),'photo.jpg');
  const res=await request('/api/strip-image',form);
  assert.equal(res.status,200);
  return {...await res.json(),name,detail:'cotton'}
 }
 return {load,catalog,save,request,upload,bucket,files}
}

test('secondary slides require admin and same origin and start hidden',async()=>{
 const s=shop();
 assert.equal((await s.request('/api/strip-settings',undefined,{})).status,401);
 assert.equal((await s.request('/api/strip-image',{},{})).status,401);
 assert.equal((await s.save({},{userId:'viewer',email:'visitor@example.com'})).status,403);
 assert.equal((await s.save({},undefined,'https://other.example')).status,403);
 const defaults=await s.load();
 assert.equal(defaults.enabled,false);
 assert.equal((await s.catalog()).strip,null);
 const empty={...defaults,enabled:true,items:[],remove:[]};
 for(const invalid of [{mode:'invalid'},{seconds:10},{direction:'invalid'},{mobile:{...defaults.mobile,count:3}},{desktop:{...defaults.desktop,height:331}}])
  assert.equal((await s.save({...empty,...invalid})).status,400);
 assert.equal((await s.save(empty)).status,201);
 assert.equal((await s.catalog()).strip,null)
});

test('pending images are excluded, saves are ordered and stale edits are rejected',async()=>{
 const s=shop(),before=await s.catalog(),settings=await s.load();
 const a=await s.upload('A'),b=await s.upload('B');
 assert.equal((await s.catalog()).strip,null);
 assert.equal((await s.request(a.image,undefined,{})).status,404);
 assert.equal((await s.request(a.image)).headers.get('Cache-Control'),'private, no-store');
 const config={...settings,enabled:true,kicker:'  ',heading:'Test </script>',items:[b,a],remove:[],mode:'slide',direction:'left'};
 assert.equal((await s.save({...config,items:[b,b]})).status,409);
 assert.equal((await s.save({...config,items:[b]})).status,409);
 assert.equal((await s.save(config)).status,201);
 assert.equal((await s.save(config)).status,409);
 await s.upload('C');
 const active=await s.catalog();
 assert.equal((await s.request(a.image,undefined,{})).status,200);
 assert.deepEqual(active.slides,before.slides);
 assert.deepEqual(active.strip.images.map(i=>i.name),['B','A']);
 assert.equal(active.strip.direction,'left');
 assert.equal(active.strip.kicker,'');
 assert.equal((await s.load()).images.length,3);
 const html=await (await s.request('/')).text();
 assert.ok(html.indexOf('id="homeStrip"')>html.indexOf('class="hero'));
 assert.ok(html.indexOf('จุดเด่นบริการ')>html.indexOf('id="homeStrip"'));
 assert.ok(!html.includes('Test </script>'));
 const next=await s.load();
 assert.equal((await s.save({...next,enabled:false,items:next.images,remove:[]})).status,201);
 assert.equal((await s.catalog()).strip,null);
 assert.equal((await s.load()).images.length,3)
});

test('strip images can be restored, then purged without removing other images',async()=>{
 const s=shop(),a=await s.upload('A'),b=await s.upload('B');
 assert.equal((await s.save({...await s.load(),items:[a,b],remove:[],enabled:true})).status,201);
 const remove=async()=>s.save({...await s.load(),items:[b],remove:[a.id]});
 assert.equal((await remove()).status,201);
 const [trash]=await (await s.request('/api/trash')).json();
 assert.equal(trash.target,'strip-image');
 assert.equal((await s.catalog()).strip.images.length,1);
 assert.equal((await s.request('/api/restore',{key:trash.key})).status,201);
 assert.equal((await s.catalog()).strip.images.length,2);
 assert.equal((await remove()).status,201);
 const purge=days=>purgeExpired(s.bucket,Date.now()+days*86400000);
 assert.equal((await purge(29)).purged,0);
 assert.equal((await purge(31)).purged,1);
 assert.equal(s.files.has(a.image.slice(1)),false);
 assert.equal(s.files.has(b.image.slice(1)),true);
 assert.equal((await s.catalog()).strip.images[0].id,b.id)
});
