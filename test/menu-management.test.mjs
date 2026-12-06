
import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../handler.mjs';
function fixture(){
 const objects=new Map(),owner={userId:'owner',email:'owner@example.com',owner:'owner@example.com'};
 const bucket={list:async({prefix})=>({objects:[...objects.keys()].filter(k=>k.startsWith(prefix)).sort().map(key=>({key}))}),get:async key=>objects.get(key)||null,put:async(key,value)=>objects.set(key,{json:async()=>JSON.parse(value)})};
 const assets=async()=>new Response('{{links}}<script>{{catalog}}</script>');
 const catalog=async()=> (await handle(new Request('https://store.example/api/catalog'),bucket,assets)).json();
 const post=async(kind,body,auth=owner,origin='https://store.example')=>{
  await new Promise(resolve=>setTimeout(resolve,2));
  return handle(new Request('https://store.example/api/'+kind,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)}),bucket,assets,auth);
 };
 return {bucket,assets,catalog,post};
}
test('menu order survives editing, adding, and maintenance checkpoints',async()=>{
 const f=fixture(),previous=(await f.catalog()).sections.map(s=>s.id),ids=[...previous].reverse();
 assert.equal((await f.post('section-order',{ids,previous})).status,201);
 assert.equal((await f.post('section-content',{id:ids[0],name:'Updated',layout:'text',text:'New content'})).status,201);
 assert.deepEqual((await f.catalog()).sections.map(s=>s.id),ids);
 assert.equal((await f.post('section-order',{ids:previous,previous})).status,409);
 assert.equal((await f.post('section-order',{ids:[ids[0],ids[0]],previous:ids})).status,409);
 assert.equal((await f.post('section',{name:'New menu'})).status,201);
 const c=await f.catalog();assert.deepEqual(c.sections.slice(0,3).map(s=>s.id),ids);
 const html=await (await handle(new Request('https://store.example/'),f.bucket,f.assets)).text();
 assert.ok(html.indexOf('Updated')<html.indexOf(c.sections[1].name));
 const checkpoint={list:async()=>({objects:[{key:'records/1~state'}]}),get:async()=>({json:async()=>({kind:'state',catalog:c,trash:[],ledger:[]})})};
 const reloaded=await (await handle(new Request('https://store.example/api/catalog'),checkpoint,f.assets)).json();
 assert.deepEqual(reloaded.sections.map(s=>s.id),c.sections.map(s=>s.id));
});
test('submenu order and locks are independent; locked descendants block parent deletion',async()=>{
 const f=fixture(),root=(await f.catalog()).sections[0];
 for(const name of ['A','B'])assert.equal((await f.post('section',{parentId:root.id,name})).status,201);
 const previous=(await f.catalog()).sections.filter(s=>s.parentId===root.id).map(s=>s.id),ids=[...previous].reverse();
 assert.equal((await f.post('section-order',{parentId:root.id,ids,previous})).status,201);
 assert.deepEqual((await f.catalog()).sections.filter(s=>s.parentId===root.id).map(s=>s.id),ids);
 assert.equal((await f.post('section-lock',{id:root.id,locked:'true'})).status,400);
 assert.equal((await f.post('section-lock',{id:root.id,locked:true})).status,201);
 for(const [kind,body] of [['section-content',{layout:'text',text:'blocked'}],['section-photo',{}],['section-photo-order',{images:[]}],['photo-detail',{detail:'blocked'}],['remove',{target:'section'}],['remove',{target:'section-photo'}],['remove',{target:'section-photos'}]])
  assert.equal((await f.post(kind,{id:root.id,...body})).status,423,kind);
 assert.equal((await f.post('section-content',{id:ids[0],layout:'text',text:'child allowed'})).status,201);
 assert.equal((await f.post('section-lock',{id:root.id,locked:false})).status,201);
 assert.equal((await f.post('section-lock',{id:ids[0],locked:true})).status,201);
 assert.equal((await f.post('remove',{target:'section',id:root.id})).status,423);
 assert.equal((await f.post('section-content',{id:root.id,layout:'text',text:'allowed'})).status,201);
});
test('menu ordering and lock APIs require admin and same origin',async()=>{
 const f=fixture(),ids=(await f.catalog()).sections.map(s=>s.id);
 for(const [kind,body] of [['section-lock',{id:ids[0],locked:true}],['section-order',{ids,previous:ids}]]){
  assert.ok([401,403].includes((await f.post(kind,body,{})).status));
  assert.equal((await f.post(kind,body,undefined,'https://other.example')).status,403);
 }
});

test('text decoration persists, can be cleared, and is escaped through typed SSR styles',async()=>{
 const f=fixture(),c=await f.catalog(),id=c.sections[0].id;
 assert.equal((await f.post('section-content',{id,layout:'text',text:'Styled',textWeight:'bold',textItalic:true,textUnderline:true})).status,201);
 let s=(await f.catalog()).sections.find(s=>s.id===id);assert.equal(s.textItalic,true);assert.equal(s.textUnderline,true);
 assert.equal((await f.post('section-content',{id,layout:'text',text:'Plain',textWeight:'normal',textItalic:false,textUnderline:false})).status,201);
 s=(await f.catalog()).sections.find(s=>s.id===id);assert.equal(s.textItalic,false);assert.equal(s.textUnderline,false);
 assert.equal((await f.post('section-content',{id,layout:'text',text:'Bad',textItalic:'italic'})).status,400);
 const decorations=Object.fromEntries(['eyebrow','title','description','button'].map(k=>[k,{italic:true,underline:true}]));
 assert.equal((await f.post('hero',{...c.hero,decorations})).status,201);
 const html=await (await handle(new Request('https://store.example/'),f.bucket,async()=>new Response('{{hero}}'))).text();
 assert.match(html,/font-style:italic;text-decoration:underline/);
 assert.deepEqual((await f.catalog()).hero.decorations,decorations);
 assert.equal((await f.post('hero',{...c.hero,decorations:{title:{italic:'x',underline:true}}})).status,400);
});

test('logo widths validate independently, persist and render on initial header',async()=>{
 const f=fixture(),hero=(await f.catalog()).hero;
 for(const [logoWidth,logoMobileWidth] of [[39,160],[481,160],[240,281],[240,39],[240.5,160],['240',160]])
  assert.equal((await f.post('hero',{...hero,logoWidth,logoMobileWidth})).status,400);
 assert.equal((await f.post('hero',{...hero,logoWidth:240,logoMobileWidth:160})).status,201);
 const c=await f.catalog();assert.equal(c.hero.logoWidth,240);assert.equal(c.hero.logoMobileWidth,160);
 assert.equal((await f.post('hero',{...hero,title:'Changed text only'})).status,201);
 assert.equal((await f.catalog()).hero.logoWidth,240);
});

test('favicon upload is independent of logo and persists through hero updates',async()=>{
 const f=fixture(),before=await f.catalog();
 const owner={userId:'owner',email:'owner@example.com',owner:'owner@example.com'};
 const png=new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,13,0x49,0x48,0x44,0x52,0,0,0,1,0,0,0,1,8,2,0,0,0]);
 const upload=async(auth=owner,bytes=png)=>{
  const form=new FormData();form.append('metadata','{}');form.append('image',new Blob([bytes],{type:'image/png'}),'favicon.png');
  return handle(new Request('https://store.example/api/favicon',{method:'POST',headers:{Origin:'https://store.example'},body:form}),f.bucket,f.assets,auth);
 };
 assert.ok([401,403].includes((await upload({})).status));
 assert.equal((await upload(owner,new Uint8Array(2*1024*1024+1))).status,400);
 assert.equal((await upload(owner,new Uint8Array([1,2,3]))).status,400);
 assert.equal((await upload()).status,201);
 const after=await f.catalog();assert.match(after.hero.favicon,/^\/media\/.+\.png$/);
 assert.equal(after.hero.logo,before.hero.logo);
 assert.equal((await handle(new Request('https://store.example'+after.hero.favicon),f.bucket,f.assets)).status,200);
 assert.equal((await f.post('hero',{...before.hero,removeLogo:true})).status,201);
 assert.equal((await f.catalog()).hero.favicon,after.hero.favicon);
 const html=await(await handle(new Request('https://store.example/'),f.bucket,async()=>new Response('{{favicon}}'))).text();
 assert.ok(html.includes(after.hero.favicon));
 assert.equal((await f.post('favicon',{remove:true})).status,201);
 assert.equal((await f.catalog()).hero.favicon,'');
 const fallback=await(await handle(new Request('https://store.example/'),f.bucket,async()=>new Response('{{favicon}}'))).text();
 assert.ok(fallback.includes('/assets/favicon-default.svg'));
});
