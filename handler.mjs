import {readLoginHistory} from './login-history.mjs';
import {saveInsight,readInsights} from './insights.mjs';
import {defaultSeo,validateSeo,seoHead,seoDiscovery,renderTrustHtml,renderGuideHtml} from './seo.mjs';
import {localIdentity,writeAccount,localLogin,localLogout} from './accounts.mjs';
const initialCategories=['เชิ้ตออฟฟิศ','เชิ้ตงานบริการ'];
const initialProducts=['Oxford Stripe','Classic Poplin','Service Camp'].map((name,i)=>({id:'s'+i,name,category:initialCategories[i===2?1:0],price:[590,550,520][i],images:['/assets/'+(i+1)+'.jpg']}));
const reply=(s,status=200)=>new Response(s,{status,headers:{'Content-Type':'text/plain;charset=UTF-8'}});
async function bucketKeys(bucket,prefix){
 let cursor,keys=[];
 do{const page=await bucket.list({prefix,cursor});keys.push(...page.objects.map(o=>o.key));cursor=page.truncated?page.cursor:null}while(cursor);
 return keys.sort()
}
async function readRows(bucket,keys){
 const rows=[];for(let i=0;i<keys.length;i+=30){const batch=await Promise.all(keys.slice(i,i+30).map(async key=>(await bucket.get(key))?.json()));rows.push(...batch.filter(Boolean))}return rows
}
// Cache immutable record objects per store. Clone them because replay mutates nested snapshots.
const recentRecords=new WeakMap();
async function readCatalogRows(bucket,keys){
 const previous=recentRecords.get(bucket)||new Map();
 const missing=keys.filter(key=>!previous.has(key));
 const fetched=new Map();
 for(let at=0;at<missing.length;at+=30){
  await Promise.all(missing.slice(at,at+30).map(async key=>{
   const obj=await bucket.get(key);if(obj)fetched.set(key,await obj.json())
  }))
 }
 const rows=[],next=new Map();let chars=0;
 for(const key of keys){
  const row=previous.get(key)||fetched.get(key);if(!row)continue;
  rows.push(row);
  const size=JSON.stringify(row).length;
  if(chars+size<=2000000){chars+=size;next.set(key,row)}
 }
 recentRecords.set(bucket,next);return structuredClone(rows)
}
async function readEvents(bucket,prefix='records/'){
 const keys=await bucketKeys(bucket,prefix);
 if(prefix!=='records/')return readRows(bucket,keys);
 const start=keys.findLastIndex(k=>k.endsWith('~state'));
 const rows=await readCatalogRows(bucket,keys.slice(Math.max(start,0)));
 // A cleanup may replace the prefix between list and get. Read the new snapshot once.
 if(start>=0&&rows[0]?.kind!=='state'||start<0&&rows.length<keys.length){
  const fresh=await bucketKeys(bucket,prefix);return expandState(await readRows(bucket,fresh.slice(Math.max(0,fresh.findLastIndex(k=>k.endsWith('~state'))))))
 }
 return expandState(rows)
}
function expandState(rows){
 const first=rows[0];return first?.kind==='state'?[first,...first.ledger,...rows.slice(1)]:rows
}
const retentionMs=30*86400000;
const allowedThaiFonts=['IBM Plex Sans Thai','Prompt','Kanit','Noto Sans Thai','Sarabun','Mitr','Anuphan','Chakra Petch'];
const defaultTheme={menuIntensity:100,submenuIntensity:100,preset:'sage',font:'IBM Plex Sans Thai',bg:'#fafaf6',heroBg:'#e6ebdf',heroEnd:'#d6e0d9',surface:'#ffffff',primary:'#163444',primaryInk:'#ffffff',ink:'#152e3b',border:'#cbd1cb'};
function initialStrip(){
 return {
  enabled:false, kicker:'EMBROIDERY', heading:'รายละเอียดงานปัก',
  mode:'fade', direction:'up', seconds:5, fit:'contain',
  desktop:{width:68,height:130,count:2}, mobile:{width:94,height:130,count:1},
  images:[], revision:''
 }
}

function stripForShop(strip){
 if(!strip?.enabled)return null;
 const images=strip.images.filter(item=>!item.pending);
 if(!images.length)return null;
 const {revision,...view}=strip;
 return {...view,images}
}

function stripSettings(data){
 const range=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 const layout=(v,max)=>v&&range(v.width,30,100)&&range(v.height,60,330)&&range(v.count,1,max)
  ? {width:v.width,height:v.height,count:v.count}:null;
 const desktop=layout(data.desktop,3),mobile=layout(data.mobile,2);
 if(!desktop||!mobile||typeof data.enabled!=='boolean'||
    typeof data.kicker!=='string'||data.kicker.length>60||
    typeof data.heading!=='string'||data.heading.length>100||
    !['still','slide','fade'].includes(data.mode)||!['up','down','left','right'].includes(data.direction)||
    !range(data.seconds,2,9)||!['cover','contain'].includes(data.fit))return null;
 return {enabled:data.enabled,kicker:data.kicker.trim(),heading:data.heading.trim(),
  mode:data.mode,direction:data.direction,seconds:data.seconds,fit:data.fit,desktop,mobile}
}

function applyStrip(strip,row,trash){
 if(row.kind==='strip-image'){
  strip.images.push({id:row.id,image:row.image,name:row.name,detail:row.detail,pending:true});
  return
 }
 if(row.kind!=='strip-settings')return;
 const images=new Map(strip.images.map(i=>[i.id,i]));
 for(const {id,key} of row.removed){
  const snapshot=images.get(id);
  if(!snapshot)continue;
  trash.set(key,{key,target:'strip-image',id,label:'ภาพใต้สไลด์หลัก · '+snapshot.name,
   expires:Date.parse(row.audit.time)+retentionMs,snapshot});
  images.delete(id)
 }
 const sorted=[];
 for(const item of row.items){
  const old=images.get(item.id);
  if(old){sorted.push({...old,...item,pending:false});images.delete(item.id)}
 }
 Object.assign(strip,row.settings,{revision:row.revision,images:[...sorted,...images.values()]})
}

function records(rows,trash=new Map()){
 let strip=initialStrip();
 let slideSizes={home:100,galleries:100,orientation:'landscape',width:280,height:210,fit:'cover'};
 let mobile={sizes:null,slideHome:null,columns:2,navSingleLine:false,navInlineBrand:false,navFontSize:100,brandFontSize:100};
 let theme={...defaultTheme};
 let seo={...defaultSeo};
 let footer={name:'Shirt-Uniform',description:'สตูดิโอยูนิฟอร์ม · ร้านตัวอย่าง'};
 let hero={eyebrow:'Shirt-Uniform / UNIFORM STUDIO',title:'เสื้อเชิ้ตทำงานสำหรับทีมคุณ',description:'เลือกเชิ้ตให้เข้ากับงาน ตั้งแต่วันประชุมในออฟฟิศ จนถึงวันที่ต้องต้อนรับลูกค้า',button:'เลือกดูเสื้อเชิ้ต'};
 let collection={eyebrow:'SHIRT COLLECTION',title:'คอลเลกชันเสื้อเชิ้ต',allLabel:'ทั้งหมด'};
 const contact={id:'order-contact',name:'ติดต่อสอบถามการสั่งทำ',layout:'text',text:'สอบถามรายละเอียดการสั่งตัดเสื้อหรือขอใบเสนอราคาได้ที่นี่',images:[]};
 const defaults=[{id:'portfolio',name:'ผลงานของเรา',layout:'gallery',anchor:'gallery-portfolio'},{id:'fabrics',name:'ผ้าตัดเสื้อ',layout:'text',text:'ยังไม่มีข้อมูลผ้า',anchor:'fabrics'},{...contact,anchor:'contact'}];
 const sections=new Map();
 function seed(){for(const [order,s] of defaults.entries())sections.set(s.id,{text:'',images:[],order,...s})}
 function addSection(s,legacy){
  if(legacy&&!s.parentId){const previous=defaults.find(d=>d.name===s.name);if(previous){sections.delete(previous.id);s.order=defaults.indexOf(previous);s.anchor=previous.id==='portfolio'?'gallery-'+s.id:previous.anchor}}
  if(!Number.isFinite(s.order))s.order=Math.max(-1,...[...sections.values()].filter(x=>(x.parentId||'')===(s.parentId||'')).map(x=>x.order??-1))+1;
  sections.set(s.id,s)
 }
 seed();
 const categories=new Set(initialCategories);
 const products=new Map(initialProducts.map(p=>[p.id,{...p,images:[...p.images]}]));
 const slides=new Map([
  ['lookbook',{id:'lookbook',image:'/assets/0.jpg',name:'เสื้อเชิ้ตสำหรับทีมออฟฟิศ'}],
  ['stripe',{id:'stripe',image:'/assets/1.jpg',name:'Oxford Stripe'}],
  ['service',{id:'service',image:'/assets/3.jpg',name:'Service Camp'}]
 ]);
 for(const {audit,...row} of rows){
  if(row.kind==='state'){
   strip=structuredClone(row.catalog.strip||initialStrip());
   footer={...footer,...row.catalog.footer};
   seo={...defaultSeo,...row.catalog.seo};
   hero={...hero,...row.catalog.hero};slideSizes={...slideSizes,...row.catalog.slideSizes};
   if(row.catalog.mobile)mobile={...mobile,...row.catalog.mobile};
   if(row.catalog.theme)theme={...theme,...row.catalog.theme};
   collection={...collection,...row.catalog.collection};
   products.clear();categories.clear();slides.clear();sections.clear();if(!row.catalog.menuVersion)seed();trash.clear();
   for(const c of row.catalog.categories)categories.add(c);
   for(const p of row.catalog.products)products.set(p.id,{...p,images:[...p.images]});
   for(const s of row.catalog.slides)slides.set(s.id,{...s});
   for(const s of row.catalog.sections)addSection({...s,images:[...s.images]},!row.catalog.menuVersion);
   for(const t of row.trash)trash.set(t.key,t)
  }
  if(row.kind==='strip-image'||row.kind==='strip-settings')applyStrip(strip,{...row,audit},trash);
  if(row.kind==='empty-trash')for(const key of row.keys){const item=trash.get(key);if(item)trash.set(key,{...item,expires:0})}
  if(row.kind==='slide-sizes')slideSizes={...slideSizes,...row.sizes};
  if(row.kind==='mobile-display')mobile={...mobile,...row.mobile};
  if(row.kind==='theme')theme={...theme,...row.theme};
  if(row.kind==='seo')seo={...defaultSeo,...row.seo};
  if(row.kind==='favicon')hero.favicon=row.favicon;
  if(row.kind==='footer')footer=row.footer;
  if(row.kind==='hero')hero={...hero,...row.hero};
  if(row.kind==='collection')collection={...collection,...row.collection};
  if(row.kind==='user'&&row.role==='remove'&&row.key)trash.set(row.key,{key:row.key,target:'user',id:row.email,label:row.email,expires:Date.parse(audit.time)+retentionMs,snapshot:{role:row.previous}});
  if(row.kind==='section')addSection({id:row.id,name:row.name,parentId:row.parentId||'',images:[],layout:row.layout||'gallery',text:row.text||''},!row.menuVersion);
  if(row.kind==='section-order')row.ids.forEach((id,order)=>{if(sections.has(id))sections.get(id).order=order});
  if(row.kind==='section-lock'&&sections.has(row.id))sections.get(row.id).locked=row.locked;
  if(row.kind==='section-content'&&sections.has(row.id))Object.assign(sections.get(row.id),{layout:row.layout,text:row.text,...(row.name?{name:row.name}:{}),...(row.textWeight?{textWeight:row.textWeight}:{}),...(typeof row.textItalic==='boolean'?{textItalic:row.textItalic}:{}),...(typeof row.textUnderline==='boolean'?{textUnderline:row.textUnderline}:{}),...(row.textSize!==undefined?{textSize:row.textSize}:{}),...(row.titleSize!==undefined?{titleSize:row.titleSize}:{}),...(row.extras!==undefined?{extras:row.extras}:{})});
  if(row.kind==='restore'){
   const item=trash.get(row.key);if(!item||Date.parse(audit?.time)>=item.expires)continue;
   const {target,id,snapshot}=item;
   if(target==='section-photos'){
    const section=sections.get(id);if(!section)continue;
    const live=new Set(section.images.map(i=>i.src));
    section.images=[...snapshot.images.filter(i=>!live.has(i.src)),...section.images]
   }
   if(target==='section-photo'){
    const section=sections.get(id);if(!section)continue;
    if(!section.images.some(i=>i.src===snapshot.image.src))section.images.splice(snapshot.index,0,snapshot.image)
   }
   if(target==='collection')collection={...snapshot};
   if(target==='section')for(const s of snapshot.entries)sections.set(s.id,s);
   if(target==='product'&&!products.has(id))products.set(id,{...snapshot,category:categories.has(snapshot.category)?snapshot.category:'',images:[...snapshot.images]});
   if(target==='strip-image'&&!strip.images.some(i=>i.id===id))strip.images.push({...snapshot});
   if(target==='slide'&&!slides.has(id))slides.set(id,{...snapshot});
   if(target==='photo'&&products.has(id)&&!products.get(id).images.includes(snapshot.src))products.get(id).images.splice(snapshot.index,0,snapshot.src);
   if(target==='category'){categories.add(id);for(const pid of snapshot.products){const p=products.get(pid);if(p&&!p.category)p.category=id}}
   trash.delete(row.key)
  }
  if(row.kind==='photo-detail'){const image=sections.get(row.id)?.images.find(i=>i.src===row.image);if(image)image.detail=row.detail}
  if(row.kind==='section-photo'){const images=sections.get(row.id)?.images;if(images&&!images.some(i=>i.src===row.image))images.push({src:row.image,caption:row.caption,detail:row.detail||''})}
  if(row.kind==='section-photo-order'){const section=sections.get(row.id);if(section){const bySrc=new Map(section.images.map(i=>[i.src,i]));const ordered=row.images.map(src=>bySrc.get(src)).filter(Boolean);const seen=new Set(ordered.map(i=>i.src));section.images=[...ordered,...section.images.filter(i=>!seen.has(i.src))]}}
  if(row.kind==='slide-order'){const ordered=row.ids.map(id=>slides.get(id)).filter(Boolean);const seen=new Set(ordered.map(s=>s.id));const rest=[...slides.values()].filter(s=>!seen.has(s.id));slides.clear();for(const s of [...ordered,...rest])slides.set(s.id,s)}
  if(row.kind==='category')categories.add(row.name);
  if(row.kind==='product')products.set(row.id,{...row,category:categories.has(row.category)?row.category:'',images:[...row.images]});
  if(row.kind==='photo')products.get(row.id)?.images.push(row.image);
  if(row.kind==='slide')slides.set(row.id,row);
  if(row.kind==='edit'){
   const product=products.get(row.id);
   if(row.target==='category'&&categories.has(row.id)&&!categories.has(row.name)){
    categories.delete(row.id);categories.add(row.name);
    for(const p of products.values())if(p.category===row.id)p.category=row.name
   }
   if(row.target==='product'&&product){product.name=row.name;product.price=row.price;product.category=categories.has(row.category)?row.category:''}
   if(row.target==='photo'&&product){const index=product.images.indexOf(row.previous);if(index!==-1)product.images[index]=row.image}
   if(row.target==='slide'&&slides.has(row.id)){const slide=slides.get(row.id);slide.name=row.name;if(row.detail!==undefined)slide.detail=row.detail;if(row.image)slide.image=row.image}
  }
  if(row.kind==='remove'){
   const {target,id,image}=row,p=products.get(id);
   if(target==='section-photo'){
    const section=sections.get(id),index=section?.images.findIndex(i=>i.src===image)??-1;
    if(index>=0){
     const [photo]=section.images.splice(index,1);
     trash.set(row.key,{key:row.key,target,id,label:audit.target,expires:Date.parse(audit.time)+retentionMs,snapshot:{image:photo,index}})
    }
    continue
   }
   if(target==='section-photos'){
    const section=sections.get(id);if(!section)continue;
    const selected=new Set(row.images),images=section.images.filter(i=>selected.has(i.src));
    if(images.length){
     section.images=section.images.filter(i=>!selected.has(i.src));
     trash.set(row.key,{key:row.key,target,id,label:audit.target,expires:Date.parse(audit.time)+retentionMs,snapshot:{images}})
    }
    continue
   }
   const removed=target==='section'?[...sections.values()].filter(s=>s.id===id||s.parentId===id):[];
   for(const s of removed)sections.delete(s.id);
   const snapshot=target==='collection'&&!collection.removed?{...collection}:removed.length?{entries:removed}:target==='product'&&p?{...p,images:[...p.images]}:target==='slide'?slides.get(id):target==='photo'&&p?{src:image,index:p.images.indexOf(image)}:target==='category'?{products:[...products.values()].filter(p=>p.category===id).map(p=>p.id)}:null;
   if(row.key&&snapshot)trash.set(row.key,{key:row.key,target,id,label:audit?.target||id,expires:Date.parse(audit.time)+retentionMs,snapshot});

   if(target==='collection')collection={...collection,removed:true};
   if(row.target==='product')products.delete(row.id);
   if(row.target==='slide')slides.delete(row.id);
   if(row.target==='photo'){const p=products.get(row.id);if(p)p.images=p.images.filter(src=>src!==row.image)}
   if(row.target==='category'){categories.delete(row.id);for(const p of products.values())if(p.category===row.id)p.category=''}
  }
 }
 return {seo,menuVersion:1,strip,slideSizes,mobile,theme,footer,hero,collection,sections:[...sections.values()].sort((a,b)=>(a.order??3)-(b.order??3)),categories:[...categories],products:[...products.values()],slides:[...slides.values()]}
}
function mediaIn(catalog,trash){
 const urls=new Set();
 for(const p of catalog.products)for(const s of p.images)urls.add(s);
 for(const s of catalog.slides)urls.add(s.image);
 for(const s of catalog.strip?.images||[])urls.add(s.image);
 if(catalog.hero?.logo)urls.add(catalog.hero.logo);
 if(catalog.hero?.favicon)urls.add(catalog.hero.favicon);
 for(const s of catalog.sections){for(const i of s.images)urls.add(i.src);if(s.extras?.lineQr)urls.add(s.extras.lineQr);if(s.extras?.textQr)urls.add(s.extras.textQr)}
 for(const t of trash.values()){const s=t.snapshot;if(t.target==='section-photos')for(const image of s.images)urls.add(image.src);if(t.target==='section-photo')urls.add(s.image.src);if(t.target==='section')for(const entry of s.entries){for(const image of entry.images)urls.add(image.src);if(entry.extras?.lineQr)urls.add(entry.extras.lineQr);if(entry.extras?.textQr)urls.add(entry.extras.textQr)}if(t.target==='photo')urls.add(s.src);if(t.target==='slide'||t.target==='strip-image')urls.add(s.image);if(t.target==='product')for(const u of s.images)urls.add(u)}
 return urls
}
export async function purgeExpired(bucket,now=Date.now()){
 const cutoff=now-60000;
 const keys=(await bucketKeys(bucket,'records/')).filter(key=>Number(key.slice(8).split('-')[0])<=cutoff);
 const start=keys.findLastIndex(key=>key.endsWith('~state'));
 const source=keys.slice(Math.max(0,start)),loaded=await readRows(bucket,source);
 if(loaded.length!==source.length)return {purged:0};
 const rows=expandState(loaded);
 const trash=new Map(),catalog=records(rows,trash);
 const expired=[...trash.values()].filter(t=>t.expires<=cutoff);
 if(!expired.length)return {purged:0};
 const before=mediaIn(catalog,trash);for(const t of expired)trash.delete(t.key);
 const keep=mediaIn(catalog,trash);
 const ledger=[];
 for(const e of rows){
  if(e.kind==='state')continue;
  if(e.kind==='user')ledger.push({kind:e.kind,email:e.email,role:e.role,audit:e.audit});
  else if(e.kind==='restore'&&e.account)ledger.push({kind:'account-restore',account:e.account,role:e.role,audit:e.audit});
  else if(['request-status','account-restore'].includes(e.kind))ledger.push(e);
  else if(e.audit)ledger.push({kind:'audit-only',audit:e.audit})
 }
 const last=keys.at(-1),key=last+'~state';
 await bucket.put(key,JSON.stringify({kind:'state',catalog,trash:[...trash.values()],ledger}));
 // The checkpoint is durable before the superseded records and unreferenced uploads are removed.
 for(const k of keys)await bucket.delete(k);
 for(const url of before)if(url?.startsWith('/media/')&&!keep.has(url)){await bucket.delete(url.slice(1));await bucket.delete(previewKey(url))}
 publicSnapshots.delete(bucket);
 return {purged:expired.length}
}
const mediaPath=/^\/media\/[\w-]+\.(?:jpeg|png|webp)$/;
const previewKey=path=>'previews/'+path.split('/').pop()+'.webp';
const maxPreviewBytes=1024*1024;
const maxImageBytes=20*1024*1024;
async function decodeImage(value){
 let type,bytes,signature;
 if(value instanceof Blob){
  type=value.type.replace('image/','');bytes=value;
  signature=String.fromCharCode(...new Uint8Array(await value.slice(0,12).arrayBuffer()))
 }else{
  if(typeof value!=='string'||value.length>2800000)return;
  const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(value);if(!match)return;
  let raw;try{raw=atob(match[2])}catch{return}
  type=match[1];signature=raw.slice(0,12);bytes=Uint8Array.from(raw,c=>c.charCodeAt(0))
 }
 const valid=type==='jpeg'&&signature.startsWith('\xff\xd8\xff')||type==='png'&&signature.startsWith('\x89PNG\r\n\x1a\n')||type==='webp'&&signature.startsWith('RIFF')&&signature.slice(8,12)==='WEBP';
 if(valid)return {type,bytes}
}
const privateJson=value=>Response.json(value,{headers:{'Cache-Control':'private, no-store'}});
function auditPrice(price){return price==null?'ไม่ระบุราคา':price+' บาท'}
function normalizeEmail(value){return typeof value==='string'?value.trim().toLowerCase():''}
function memberships(events,owner){
 const users=new Map();
 if(owner)users.set(owner,'owner');
 for(const row of events){
  if((row.kind==='restore'||row.kind==='account-restore')&&row.account&&row.account!==owner)users.set(row.account,row.role);
  if(row.kind!=='user'||row.email===owner)continue;
  if(row.role==='remove')users.delete(row.email);
  else users.set(row.email,row.role)
 }
 return users
}
// Records and checkpoints are append-only. Recheck their keys before using a public catalog snapshot.
const publicSnapshots=new WeakMap();
async function publicSnapshot(bucket){
 const keys=await bucketKeys(bucket,'records/');
 const active=keys.slice(Math.max(0,keys.findLastIndex(key=>key.endsWith('~state'))));
 const revision=active.join('\n'),previous=publicSnapshots.get(bucket);
 if(previous?.revision===revision)return previous.snapshot;
 const snapshot=await loadPublicSnapshot(bucket,active,revision);
 publicSnapshots.set(bucket,{revision,snapshot});
 return snapshot
}
async function loadPublicSnapshot(bucket,active,revision){
  let catalog;
  if(active.length){
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(revision));
   const tag=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
   const indexKey='indexes/public-catalog-v1';
   const cached=await (await bucket.get(indexKey))?.json();
   if(cached?.tag===tag)catalog=cached.catalog;
   else{
    const rows=await readCatalogRows(bucket,active);
    if(rows.length!==active.length)return publicSnapshotAfterCompaction(bucket);
    catalog=records(expandState(rows));
    if(bucket.put)await bucket.put(indexKey,JSON.stringify({tag,catalog})).catch(()=>{})
   }
  }else catalog=records([]);
  return {catalog,media:mediaIn(catalog,new Map())}
}
async function publicSnapshotAfterCompaction(bucket){
 const catalog=records(await readEvents(bucket));return {catalog,media:mediaIn(catalog,new Map())}
}
const visitorBaseCount=81500;
const analyticsKey='analytics/views.json';
const bangkokDay=(ms=Date.now())=>new Date(ms+7*3600000).toISOString().slice(0,10);
async function readViewMap(bucket,db){
 if(db){
  try{
   await db.prepare('CREATE TABLE IF NOT EXISTS page_views (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)').run();
   const res=await db.prepare('SELECT day, views FROM page_views ORDER BY day ASC').all();
   const map={};for(const r of res.results||[])map[r.day]=Number(r.views)||0;
   return map
  }catch{}
 }
 try{const obj=await bucket.get(analyticsKey);const raw=obj?await obj.json():{};return raw&&typeof raw==='object'?raw:{}}catch{return {}}
}
async function readTotalViews(bucket,db){
 if(db){
  try{
   await db.prepare('CREATE TABLE IF NOT EXISTS page_views (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)').run();
   const row=await db.prepare('SELECT COALESCE(SUM(views),0) AS total FROM page_views').first();
   return visitorBaseCount+(Number(row?.total)||0)
  }catch{}
 }
 const map=await readViewMap(bucket,null);
 return visitorBaseCount+Object.values(map).reduce((a,b)=>a+(Number(b)||0),0)
}
async function hitLimit(bucket,scope,ip,max,windowMs,now=Date.now()){
 if(!ip||typeof bucket.get!=='function'||typeof bucket.put!=='function')return false;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope+'/'+ip))),v=>v.toString(16).padStart(2,'0')).join('');
 const key='limits/'+hash;
 let prior=null;try{const o=await bucket.get(key);prior=o?await o.json():null}catch{}
 const active=prior&&prior.until>now;
 if(active&&prior.count>=max)return true;
 await bucket.put(key,JSON.stringify({count:active?prior.count+1:1,until:active?prior.until:now+windowMs}));
 return false
}
async function logSecurityEvent(bucket,db,{type,status,method,path,ip,country,detail}={}){
 const row={id:crypto.randomUUID(),time:Date.now(),type:String(type||'unknown').slice(0,40),status:Number(status)||0,method:String(method||'GET').slice(0,12),path:String(path||'/').slice(0,180),ip:ip?String(ip).slice(0,64):null,country:country?String(country).slice(0,8):null,detail:detail?String(detail).slice(0,200):''};
 if(db){
  try{
   await db.prepare('CREATE TABLE IF NOT EXISTS security_events (id TEXT PRIMARY KEY, time INTEGER NOT NULL, type TEXT NOT NULL, status INTEGER NOT NULL, method TEXT NOT NULL, path TEXT NOT NULL, ip TEXT, country TEXT, detail TEXT)').run();
   await db.prepare('INSERT INTO security_events (id,time,type,status,method,path,ip,country,detail) VALUES (?,?,?,?,?,?,?,?,?)').bind(row.id,row.time,row.type,row.status,row.method,row.path,row.ip,row.country,row.detail).run();
   await db.prepare('DELETE FROM security_events WHERE id NOT IN (SELECT id FROM security_events ORDER BY time DESC LIMIT 500)').run();
   return
  }catch{}
 }
 if(typeof bucket?.put==='function'){
  try{await bucket.put('security-events/'+row.time+'-'+row.id,JSON.stringify(row))}catch{}
 }
}
async function readCloudflareSecurity(cfToken,cfZoneId,days=7){
 const token=String(cfToken||'').trim(),zone=String(cfZoneId||'').trim();
 if(!token||!zone)return {configured:false,missing:[!token&&'CF_API_TOKEN',!zone&&'CF_ZONE_ID'].filter(Boolean)};
 if(!/^[a-f0-9]{32}$/i.test(zone))return {configured:true,error:'รูปแบบ CF_ZONE_ID ไม่ถูกต้อง (ต้องเป็นตัวอักษร/ตัวเลข 32 ตัว)'};
 const since=bangkokDay(Date.now()-Math.max(1,days)*86400000),until=bangkokDay(Date.now()+86400000);
 const query=`query{viewer{zones(filter:{zoneTag:"${zone}"}){httpRequests1dGroups(limit:31,filter:{date_geq:"${since}",date_lt:"${until}"}){dimensions{date}sum{requests cachedRequests threats pageViews countryMap{clientCountryName requests threats}}}}}}`;
 try{
  const res=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query}),signal:AbortSignal.timeout(5000)});
  const text=await res.text();
  let payload=null;try{payload=JSON.parse(text)}catch{}
  if(!res.ok||payload?.errors?.length){
   const e=payload?.errors?.[0];
   const code=e?.code?` (code ${e.code})`:'';
   const msg=e?.message||text.slice(0,160)||('HTTP '+res.status);
   const hint=e?.code===9106||/authentication|unauthorized|token/i.test(msg)?' — ตรวจสอบว่าวาง CF_API_TOKEN ครบถ้วนและมีสิทธิ์ Zone Analytics: Read':'';
   return {configured:true,error:`HTTP ${res.status}${code}: ${msg}${hint}`};
  }
  const groups=payload?.data?.viewer?.zones?.[0]?.httpRequests1dGroups||[];
  let requests=0,cached=0,threats=0,pageViews=0;
  const countries=new Map();
  for(const g of groups){
   const s=g.sum||{};
   requests+=Number(s.requests)||0;cached+=Number(s.cachedRequests)||0;threats+=Number(s.threats)||0;pageViews+=Number(s.pageViews)||0;
   for(const c of s.countryMap||[]){
    const k=c.clientCountryName||'Unknown',cur=countries.get(k)||{country:k,requests:0,threats:0};
    cur.requests+=Number(c.requests)||0;cur.threats+=Number(c.threats)||0;countries.set(k,cur);
   }
  }
  const topCountries=[...countries.values()].sort((a,b)=>(b.threats-a.threats)||(b.requests-a.requests)).slice(0,6);
  return {configured:true,requests,cached,threats,pageViews,topCountries}
 }catch(err){return {configured:true,error:'เชื่อมต่อ Cloudflare API ไม่สำเร็จ'+(err?.message?' ('+err.message+')':'')}}
}
async function readSecurityReport(bucket,db,days=7,cfToken='',cfZoneId=''){
 const span=[1,7,30].includes(days)?days:7,cutoff=Date.now()-span*86400000;
 let rows=[];
 if(db){
  try{
   await db.prepare('CREATE TABLE IF NOT EXISTS security_events (id TEXT PRIMARY KEY, time INTEGER NOT NULL, type TEXT NOT NULL, status INTEGER NOT NULL, method TEXT NOT NULL, path TEXT NOT NULL, ip TEXT, country TEXT, detail TEXT)').run();
   const res=await db.prepare('SELECT id,time,type,status,method,path,ip,country,detail FROM security_events WHERE time >= ? ORDER BY time DESC LIMIT 200').bind(cutoff).all();
   rows=res.results||[];
  }catch{}
 }else{
  try{rows=(await readEvents(bucket,'security-events/')).filter(r=>r&&r.time>=cutoff).sort((a,b)=>b.time-a.time).slice(0,200)}catch{}
 }
 const summary={total:rows.length,rateLimited:0,authFailed:0,unauthorized:0};
 const ipMap=new Map(),pathMap=new Map();
 for(const r of rows){
  if(['login_locked','inquiry_rate_limited'].includes(r.type))summary.rateLimited++;
  else if(r.type==='login_failed')summary.authFailed++;
  else if(['unauthorized_admin','forbidden_origin','google_auth_denied'].includes(r.type))summary.unauthorized++;
  if(r.ip){
   const cur=ipMap.get(r.ip)||{ip:r.ip,country:r.country||'',count:0,lastSeen:r.time};
   cur.count++;if(!cur.country&&r.country)cur.country=r.country;if(r.time>cur.lastSeen)cur.lastSeen=r.time;
   ipMap.set(r.ip,cur);
  }
  const p=r.path||'/';pathMap.set(p,(pathMap.get(p)||0)+1);
 }
 const topIps=[...ipMap.values()].sort((a,b)=>b.count-a.count).slice(0,8);
 const topPaths=[...pathMap.entries()].map(([path,count])=>({path,count})).sort((a,b)=>b.count-a.count).slice(0,8);
 const cloudflare=await readCloudflareSecurity(cfToken,cfZoneId,span);
 return {days:span,summary,topIps,topPaths,events:rows.slice(0,100),cloudflare}
}
async function recordVisit(bucket,db,now=Date.now()){
 const day=bangkokDay(now);
 if(db){
  try{
   await db.prepare('CREATE TABLE IF NOT EXISTS page_views (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)').run();
   await db.prepare('INSERT INTO page_views (day, views) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET views = views + 1').bind(day).run();
   const row=await db.prepare('SELECT COALESCE(SUM(views),0) AS total, COALESCE(MAX(CASE WHEN day=? THEN views ELSE 0 END),0) AS today FROM page_views').bind(day).first();
   const recorded=Number(row?.total)||0;
   return {total:visitorBaseCount+recorded,today:Number(row?.today)||0,recorded}
  }catch{}
 }
 const map=await readViewMap(bucket,null);
 map[day]=(Number(map[day])||0)+1;
 await bucket.put(analyticsKey,JSON.stringify(map));
 const recorded=Object.values(map).reduce((a,b)=>a+(Number(b)||0),0);
 return {total:visitorBaseCount+recorded,today:map[day],recorded}
}
function comparePeriod(current,previous){
 const diff=current-previous;
 const pct=previous>0?Math.round((diff/previous)*1000)/10:(current>0?100:0);
 return {current,previous,diff,pct}
}
async function readVisitStats(bucket,db,now=Date.now()){
 const map=await readViewMap(bucket,db);
 const recordedTotal=Object.values(map).reduce((a,b)=>a+(Number(b)||0),0);
 const dayKey=offset=>bangkokDay(now-offset*86400000);
 const sumRange=(startOffset,count)=>{let s=0;for(let i=0;i<count;i++)s+=Number(map[dayKey(startOffset+i)])||0;return s};
 const todayKey=dayKey(0);
 const [yr,mo]=todayKey.split('-').map(Number);
 const ym=(y,m)=>y+'-'+String(m).padStart(2,'0');
 const sumPrefix=prefix=>Object.entries(map).reduce((a,[k,v])=>k.startsWith(prefix)?a+(Number(v)||0):a,0);
 const thisMonthKey=ym(yr,mo);
 const prevMo=mo===1?12:mo-1,prevMoYr=mo===1?yr-1:yr;
 const prevMonthKey=ym(prevMoYr,prevMo);
 const daily=[];
 for(let i=13;i>=0;i--){const k=dayKey(i);daily.push({key:k,label:k.slice(5),views:Number(map[k])||0})}
 const weekly=[];
 for(let w=7;w>=0;w--){
  const start=dayKey(w*7+6),end=dayKey(w*7);
  weekly.push({key:start+'..'+end,label:start.slice(5)+'–'+end.slice(5),views:sumRange(w*7,7)})
 }
 const monthly=[];
 for(let m=11;m>=0;m--){
  const d=new Date(Date.UTC(yr,mo-1-m,1));
  const k=ym(d.getUTCFullYear(),d.getUTCMonth()+1);
  monthly.push({key:k,label:k,views:sumPrefix(k)})
 }
 const yearsSet=new Set([String(yr-1),String(yr)]);
 for(const k of Object.keys(map))if(/^\d{4}-/.test(k))yearsSet.add(k.slice(0,4));
 const yearly=[...yearsSet].sort().map(y=>({key:y,label:y,views:sumPrefix(y+'-')}));
 return {
  base:visitorBaseCount,
  recordedTotal,
  total:visitorBaseCount+recordedTotal,
  todayKey,
  compare:{
   daily:comparePeriod(Number(map[todayKey])||0,Number(map[dayKey(1)])||0),
   weekly:comparePeriod(sumRange(0,7),sumRange(7,7)),
   monthly:comparePeriod(sumPrefix(thisMonthKey),sumPrefix(prevMonthKey)),
   yearly:comparePeriod(sumPrefix(yr+'-'),sumPrefix((yr-1)+'-'))
  },
  series:{daily,weekly,monthly,yearly}
 }
}

function menuTabColors(theme,key){
 const value=Number.isInteger(theme[key])?Math.max(0,Math.min(100,theme[key])):100;
 const channels=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const base=channels(theme.primary),surface=channels(theme.surface);
 const rgb=base.map((v,i)=>Math.round(v*value/100+surface[i]*(1-value/100)));
 const bg='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
 const lum=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 return {bg,ink:lum>.179?'#111820':'#ffffff'};
}
async function storefront(bucket,assets,db,requestUrl){
 const [template,{catalog},totalViews]=await Promise.all([assets('/index.html').then(page=>page.text()),publicSnapshot(bucket),readTotalViews(bucket,db)]);
 const {hero,footer,sections,slideSizes,mobile,theme:rawTheme,slides}=catalog;
 const theme={...defaultTheme,...rawTheme};
 const fontName=allowedThaiFonts.includes(theme.font)?theme.font:defaultTheme.font;
 const fontUrl='https://fonts.googleapis.com/css2?family='+encodeURIComponent(fontName).replace(/%20/g,'+')+':wght@400;500;600;700&display=swap';
 const menuColors=menuTabColors(theme,'menuIntensity'),submenuColors=menuTabColors(theme,'submenuIntensity');
 const themeStyle='<style id="siteTheme">:root{--font-sans:"'+fontName+'",system-ui,-apple-system,sans-serif;--bg:'+theme.bg+';--hero-bg:'+theme.heroBg+';--hero-end:'+theme.heroEnd+';--surface:'+theme.surface+';--primary:'+theme.primary+';--primary-ink:'+theme.primaryInk+';--ink:'+theme.ink+';--border:'+theme.border+';--menu-bg:'+menuColors.bg+';--menu-ink:'+menuColors.ink+';--submenu-bg:'+submenuColors.bg+';--submenu-ink:'+submenuColors.ink+'}</style>';
 const roots=sections.filter(item=>!item.parentId);
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const anchor=item=>'#'+escape(item.anchor||'gallery-'+item.id);
 const brand=hero.brand||hero.eyebrow||footer.name||'';
 const logo=hero.logo?escape(hero.logo):'';
 const activeSeo={...catalog.seo};
 if(activeSeo.shareImage?.startsWith('/media/')&&!mediaIn(catalog,new Map()).has(activeSeo.shareImage))activeSeo.shareImage='';
 const metadata=seoHead(activeSeo,{title:brand||hero.title||'หน้าร้าน',description:hero.description,brand},requestUrl,sections);
 const ssrSections=roots.map(root=>{
  const kids=sections.filter(s=>s.parentId===root.id);
  const subList=kids.length?'<p>'+kids.map(k=>escape(k.name)).join(' · ')+'</p>':'';
  const bodyText=root.text?'<p>'+escape(root.text.slice(0,400))+'</p>':'';
  return '<section class="catalog"><div class="wrap"><h2>'+escape(root.name)+'</h2>'+subList+bodyText+'</div></section>';
 }).join('');
 const parts={
  brand:escape(brand),brandLogo:logo?'<img class="brand-logo" src="'+logo+'" alt="" style="--logo-width:'+(hero.logoWidth??44)+'px;--logo-mobile-width:'+(hero.logoMobileWidth??44)+'px">':'',
  favicon:'<link id="siteFavicon" rel="icon" href="'+escape(hero.favicon||'/assets/favicon-default.svg')+'">',
  fontUrl:escape(fontUrl),themeStyle,
  visitorCount:'<strong class="vc-num" title="ยอดผู้เข้าชมเว็บไซต์">'+totalViews.toLocaleString('en-US')+'</strong>',
  title:escape(metadata.title),seoHead:metadata.head,trustSection:renderTrustHtml(activeSeo),guideSection:renderGuideHtml(activeSeo,sections),ssrSections,
  footerName:escape(footer.name),footerDescription:escape(footer.description),
  links:roots.map(item=>'<a href="'+anchor(item)+'">'+escape(item.name)+'</a>').join(''),
  hero:[['small','eyebrow'],['h1','title'],['p','description'],['a','button']].map(([tag,key])=>{
   const link=tag==='a'?' class="btn" href="'+(roots.length?anchor(roots[0]):'#sections')+'"':'';
   const hidden=!hero[key]||(tag==='a'&&!roots.length)?' hidden':'';
   const desktop=Number(hero.sizes?.[key]??100),mob=Number(mobile?.sizes?.[key]??desktop);
   const decoration=';font-style:'+(hero.decorations?.[key]?.italic?'italic':'normal')+';text-decoration:'+(hero.decorations?.[key]?.underline?'underline':'none');
   const fw=hero.weights?.[key]==='bold'?';--fw:700':hero.weights?.[key]==='normal'?';--fw:400':'';
   return '<'+tag+link+hidden+'><span style="--fs-desktop:'+desktop+'%;--fs-mobile:'+mob+'%'+fw+decoration+'">'+escape(hero[key])+'</span></'+tag+'>'
  }).join(''),
  catalog:JSON.stringify({strip:stripForShop(catalog.strip),seo:catalog.seo,hero,footer,sections,slideSizes,mobile,theme,slides:slides.map(({id,image,name,detail})=>({id,image,name,detail}))}).replace(/</g,'\\u003c')
 };
 return new Response(template.replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]??''),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})
}
export async function handle(req,bucket,assets,context={}){
 const response=await routeRequest(req,bucket,assets,context);
 const headers=new Headers(response.headers);
 if(/^\/(?:admin|manage|login|api|auth)(?:\/|$)/.test(new URL(req.url).pathname))headers.set('X-Robots-Tag','noindex, nofollow');
 headers.set('X-Content-Type-Options','nosniff');
 headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 if(headers.get('Content-Type')?.includes('text/html')){
  headers.set('Content-Security-Policy',"script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  headers.set('X-Frame-Options','DENY')
 }
 if(new URL(req.url).protocol==='https:')headers.set('Strict-Transport-Security','max-age=31536000; includeSubDomains')
 return new Response(response.body,{status:response.status,headers})
}
async function routeRequest(req,bucket,assets,context={}){
 const url=new URL(req.url),path=url.pathname;
 const maintenance=path==='/api/maintenance';
 if(maintenance){
  if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
  const authorization=req.headers.get('Authorization');
  if(context.maintenanceToken&&authorization==='Bearer '+context.maintenanceToken){
   return privateJson(await purgeExpired(bucket))
  }
 }
 if(req.method==='GET'&&(path==='/'||path==='/index.html'))return storefront(bucket,async path=>assets(path),context.db,req.url);
 if(path==='/login'&&req.method==='GET')return assets('/login.html');
 if(req.method==='GET'&&['/robots.txt','/sitemap.xml'].includes(path))return seoDiscovery(path,(await publicSnapshot(bucket)).catalog.seo);
 if(req.method==='GET'&&path==='/api/catalog'){
  const {catalog}=await publicSnapshot(bucket);
  return privateJson({...catalog,strip:stripForShop(catalog.strip)})
 }
 if(req.method==='POST'&&path==='/api/insights'){
  if(req.headers.get('Origin')!==url.origin)return reply('ไม่มีสิทธิ์',403);
  if(Number(req.headers.get('Content-Length'))>2048)return reply('ข้อมูลใหญ่เกินไป',413);
  if(await hitLimit(bucket,'insights',context.ip,120,60000))return reply('Too many events',429);
  let event;try{const body=await req.text();if(body.length>2048)return reply('',413);event=JSON.parse(body)}catch{return reply('',400)}
  if(!event||typeof event!=='object'||typeof event.kind!=='string')return reply('',400);
  if(event.kind==='visit'&&await hitLimit(bucket,'insight-visit',context.ip,1,1800000))return privateJson({deduped:true});
  const catalog=['image','category'].includes(event.kind)?(await publicSnapshot(bucket)).catalog:{sections:[]};
  const saved=await saveInsight(context.db,event,req,catalog);
  return saved?privateJson({ok:true}):reply('Invalid event or analytics unavailable',400)
 }
 if(req.method==='POST'&&path==='/api/visit'){
  if(req.headers.get('Origin')!==url.origin){
   await logSecurityEvent(bucket,context.db,{type:'forbidden_origin',status:403,method:req.method,path,ip:context.ip,country:context.country,detail:'Origin mismatch: '+(req.headers.get('Origin')||'none')});
   return reply('ไม่มีสิทธิ์',403);
  }
  if(await hitLimit(bucket,'visit',context.ip,1,1800000))return privateJson({total:await readTotalViews(bucket,context.db),deduped:true});
  return privateJson(await recordVisit(bucket,context.db))
 }
 const adminRoute=['/admin','/manage','/admin/classic'].includes(path.replace(/\/$/,''));
 if(['/workspace.html','/classic.html'].includes(path))return reply('',404);
 const protectedRead=adminRoute||path==='/api/strip-settings'||['/api/preview-queue','/api/users','/api/requests','/api/trash','/api/local-users','/api/login-history','/api/history','/api/analytics','/api/security'].includes(path);
 const check=protectedRead||path==='/api/session'||(req.method==='POST'&&!['/api/inquiry','/api/login','/api/logout'].includes(path));
 const local=check?await localIdentity(req,bucket,context.googleOwner):null;
 const email=local?(local.email||'local:'+local.username):normalizeEmail(context.email),owner=normalizeEmail(context.owner);
 // The owner's identity and local roles are already verified for these read-only routes.
 const directRoleRead=req.method==='GET'&&(local||context.userId&&email&&email===owner)&&(adminRoute||['/api/session','/api/local-users','/api/login-history','/api/analytics','/api/security'].includes(path));
 const events=check&&!directRoleRead&&(local||context.userId)&&email?await readEvents(bucket):[];
 const users=memberships(events,owner),role=local?local.role:context.userId&&email?users.get(email):null;
 const allowed=role==='owner'||role==='admin';
 if(path==='/api/session'&&req.method==='GET')return privateJson({admin:allowed,local:!!local,provider:local?.provider||'local',role:role||null});
 if(check&&!allowed&&adminRoute){const page=await assets('/login.html');const headers=new Headers(page.headers);headers.set('Cache-Control','private, no-store');return new Response(page.body,{headers})}
 if(check&&!allowed){
  const status=context.userId?403:401;
  await logSecurityEvent(bucket,context.db,{type:'unauthorized_admin',status,method:req.method,path,ip:context.ip,country:context.country,detail:email||'ไม่ได้ลงชื่อเข้าใช้'});
  return new Response('เฉพาะผู้ดูแลร้านที่ลงชื่อเข้าใช้',{status,headers:{'Content-Type':'text/plain;charset=UTF-8','Cache-Control':'private, no-store'}});
 }
 if(maintenance){
  if(req.headers.get('Origin')!==url.origin)return reply('ไม่มีสิทธิ์',403);
  return privateJson(await purgeExpired(bucket))
 }
 if(req.method==='GET'&&path==='/api/strip-settings')return privateJson(records(events).strip);
 if(req.method==='GET'&&path==='/api/analytics')return privateJson({...await readVisitStats(bucket,context.db),insights:await readInsights(context.db,Number(url.searchParams.get('days')))});
 if(req.method==='GET'&&path==='/api/security')return privateJson(await readSecurityReport(bucket,context.db,Number(url.searchParams.get('days')),context.cfToken,context.cfZoneId));
 if(req.method==='GET'&&path==='/api/login-history'){try{return privateJson(await readLoginHistory(bucket,url.searchParams.get('cursor')))}catch{return reply('โหลดประวัติการเข้าสู่ระบบไม่สำเร็จ',400)}}
 if(req.method==='GET'&&path==='/api/local-users')return privateJson((await readEvents(bucket,'accounts/')).map(({username,role,createdAt,updatedAt})=>({username,role,createdAt:createdAt||null,updatedAt:updatedAt||null})));
 if(req.method==='GET'&&path==='/api/trash'){
  const trash=new Map();records(events,trash);return privateJson([...trash.values()].filter(t=>Date.now()<t.expires).map(({snapshot,...item})=>item).reverse())
 }
 if(req.method==='GET'&&path==='/api/requests'){
  const status=new Map(events.filter(e=>e.kind==='request-status').map(e=>[e.id,e.done]));
  return privateJson((await readEvents(bucket,'inquiries/')).reverse().map(r=>({...r,done:status.get(r.id)===true})))
 }
 if(req.method==='GET'&&path==='/api/users')return privateJson(context.googleOwner?[{email:context.googleOwner,role:'owner'}]:[]);
 if(path==='/api/user')return reply('ใช้บัญชี Google เจ้าของร้านหรือบัญชี Local',410);
 if(req.method==='GET'&&path==='/api/history')return privateJson(events.filter(e=>e.audit).reverse().map(e=>e.audit));
 if(req.method==='GET'&&adminRoute){
  const response=await assets(path.replace(/\/$/,'')==='/admin/classic'?'/classic.html':'/workspace.html');const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');
  return new Response(response.body,{status:response.status,headers})
 }
 if(req.method==='GET'&&path==='/api/preview-queue'){
  const saved=new Set(await bucketKeys(bucket,'previews/'));
  return privateJson([...mediaIn(records(events),new Map())].filter(src=>mediaPath.test(src)&&!saved.has(previewKey(src))))
 }
 if(req.method==='GET'){if(/^\/media\/[\w-]+\.(jpeg|png|webp)$/.test(path)){
  const {media,catalog}=await publicSnapshot(bucket);
  if(!media.has(path))return reply('',404);
  const hiddenImage=catalog.strip?.images.some(i=>i.image===path&&(i.pending||!catalog.strip.enabled));
  if(hiddenImage){
   const session=await localIdentity(req,bucket,context.googleOwner);
   const role=session?.role||(context.userId&&memberships(await readEvents(bucket),owner).get(email));
   if(!['owner','admin'].includes(role))return reply('',404)
  }
  const preview=url.searchParams.get('size')==='preview'&&await bucket.get(previewKey(path));const obj=preview||await bucket.get(path.slice(1));const cacheHeader=hiddenImage?'private, no-store':'public, max-age=604800, stale-while-revalidate=2592000';if(obj?.httpEtag&&req.headers.get('If-None-Match')===obj.httpEtag)return new Response(null,{status:304,headers:{ETag:obj.httpEtag,'Cache-Control':cacheHeader}});return obj?new Response(obj.body,{headers:{...(obj.httpEtag?{ETag:obj.httpEtag}:{}),'Content-Type':preview?'image/webp':'image/'+path.split('.').pop(),'Cache-Control':cacheHeader,'X-Content-Type-Options':'nosniff'}}):reply('',404)}return assets(path)}
 if(req.method!=='POST'||!['/api/strip-settings','/api/strip-image','/api/favicon','/api/section-order','/api/section-lock','/api/seo','/api/empty-trash','/api/photo-preview','/api/footer','/api/photo-detail','/api/slide-sizes','/api/slide-order','/api/mobile-display','/api/theme','/api/section-photo-order','/api/hero','/api/collection','/api/product','/api/category','/api/photo','/api/slide','/api/remove','/api/user','/api/edit','/api/inquiry','/api/section','/api/section-photo','/api/section-content','/api/login','/api/logout','/api/local-user','/api/restore','/api/request-status'].includes(path))return reply('',404);
 if(req.headers.get('Origin')!==url.origin){
  await logSecurityEvent(bucket,context.db,{type:'forbidden_origin',status:403,method:req.method,path,ip:context.ip,country:context.country,detail:'Origin mismatch: '+(req.headers.get('Origin')||'none')});
  return reply('ไม่มีสิทธิ์',403);
 }
 const contentType=req.headers.get('Content-Type')||'';
 const multipart=contentType.startsWith('multipart/form-data')&&['/api/strip-image','/api/favicon','/api/photo-preview','/api/hero','/api/product','/api/photo','/api/section-photo','/api/section-content','/api/slide','/api/edit'].includes(path);
 if(!multipart&&!contentType.startsWith('application/json'))return reply('',415);
 const limit=multipart?(path==='/api/section-content'?maxImageBytes*2:maxImageBytes)+maxPreviewBytes+65536:path==='/api/inquiry'?12000:['/api/login','/api/logout'].includes(path)?4096:2850000;
 const tooLarge=()=>reply('รูปภาพต้องมีขนาดไม่เกิน 20 MB ต่อรูป',413);
 if(Number(req.headers.get('Content-Length'))>limit)return tooLarge();
 const stream=req.body?.getReader();if(!stream)return reply('',400);
 let size=0;const chunks=[];
 while(true){const {value,done}=await stream.read();if(done)break;size+=value.length;if(size>limit){await stream.cancel();return tooLarge()}chunks.push(value)}
 let data,preview;
 try{
  const blob=new Blob(chunks,{type:contentType});chunks.length=0;
  if(multipart){
   const form=await new Response(blob,{headers:{'Content-Type':contentType}}).formData();
   const image=form.get('image'),textQrImage=form.get('textQrImage');
   if(!(image instanceof Blob)&&!(textQrImage instanceof Blob))return reply('กรุณาเลือกรูป',400);
   if(image instanceof Blob&&image.size>maxImageBytes)return tooLarge();
   if(textQrImage instanceof Blob&&textQrImage.size>maxImageBytes)return tooLarge();
   data=JSON.parse(form.get('metadata'));
   if(image instanceof Blob)data.image=image;
   if(textQrImage instanceof Blob)data.textQrImage=textQrImage;
   const small=form.get('preview');if(small instanceof Blob){if(small.size>maxPreviewBytes)return tooLarge();preview=await decodeImage(small);if(preview?.type!=='webp')return reply('รูปตัวอย่างไม่ถูกต้อง',400)}
  }else data=JSON.parse(await blob.text())
 }catch{return reply('ข้อมูลไม่ถูกต้อง',400)}
 if(!data||typeof data!=='object')return reply('',400);
 async function saveImage(key,img){await bucket.put(key,img.bytes);if(preview)await bucket.put(previewKey(key),preview.bytes)}
 if(path==='/api/photo-preview'){
  if(!multipart||!mediaPath.test(data.src)||data.image.size>maxPreviewBytes)return reply('',400);
  if(!mediaIn(records(events),new Map()).has(data.src))return reply('',404);
  const small=await decodeImage(data.image);if(small?.type!=='webp')return reply('',400);
  await bucket.put(previewKey(data.src),small.bytes);return reply('',200)
 }
 if(path==='/api/login'){
  const res=await localLogin(req,bucket,data,context.ip);
  if(res.status===401||res.status===429)await logSecurityEvent(bucket,context.db,{type:res.status===429?'login_locked':'login_failed',status:res.status,method:req.method,path,ip:context.ip,country:context.country,detail:'username: '+String(data.username||'').trim().toLowerCase().slice(0,40)});
  return res
 }
 if(path==='/api/logout')return localLogout(req,bucket);
 if(path==='/api/inquiry'){
  const clean=(key,max)=>typeof data[key]==='string'&&data[key].trim().length<=max?data[key].trim():'';
  const items=clean('items',1500),org=clean('org',160),contact=clean('contact',200),quantity=data.quantity;
  if(!items||!org||!contact||!Number.isSafeInteger(quantity)||quantity<1)return reply('กรุณากรอกรายการ จำนวน ชื่อองค์กร และช่องทางติดต่อให้ครบ',400);
  if(await hitLimit(bucket,'inquiry',context.ip,5,600000)){
   await logSecurityEvent(bucket,context.db,{type:'inquiry_rate_limited',status:429,method:req.method,path,ip:context.ip,country:context.country,detail:'ส่งฟอร์มขอใบเสนอราคาเกิน 5 ครั้ง/10 นาที'});
   return reply('ส่งคำขอบ่อยเกินไป กรุณาลองใหม่ภายหลัง',429);
  }
  const id=crypto.randomUUID(),time=new Date();
  await bucket.put('inquiries/'+time.getTime()+'-'+id,JSON.stringify({id,time:time.toISOString(),items,org,contact,quantity}));
  return privateJson({id})
 }
 const kind=path.split('/').pop(),name=typeof data.name==='string'?data.name.trim():'';const trash=new Map(),catalog=records(events,trash);

 const sectionMutation=['section-content','section-photo','section-photo-order','photo-detail'].includes(kind)||(kind==='remove'&&['section','section-photo','section-photos'].includes(data.target));
 let lockedTargets=sectionMutation?catalog.sections.filter(s=>s.id===data.id||(kind==='remove'&&data.target==='section'&&s.parentId===data.id)):[];
 if(kind==='restore'){const item=trash.get(data.key);if(item&&['section-photo','section-photos'].includes(item.target))lockedTargets=catalog.sections.filter(s=>s.id===item.id)}
 if(lockedTargets.some(s=>s.locked))return reply('เมนูนี้ปิดการแก้ไขอยู่ กรุณาเปิดการแก้ไขก่อน',423);
 if(['category','slide','product'].includes(kind)&&(!name||name.length>80))return reply('กรุณาตรวจสอบชื่อ',400);
 const price=data.price===''?null:data.price??null;
 if((kind==='product'||(kind==='edit'&&data.target==='product'))&&price!==null&&(!Number.isSafeInteger(price)||price<1))return reply('กรุณาระบุราคาเป็นจำนวนเต็มบวก หรือเว้นว่าง',400);
 let row={kind,name};
 let description=name;
 if(data.detail!==undefined&&(typeof data.detail!=='string'||data.detail.length>1200))return reply('คำอธิบายยาวเกินกำหนด',400);
 const detail=data.detail?.trim()||'';
 const validScale=value=>Number.isInteger(value)&&value>=40&&value<=300;
 const validMobileScale=value=>Number.isInteger(value)&&value>=30&&value<=300;

 if(kind==='strip-image'){
  if(!multipart||!(data.image instanceof Blob)||!name||name.length>80)return reply('กรุณาตรวจสอบรูปและชื่อภาพ',400);
  const img=await decodeImage(data.image);
  if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
  const key='media/'+crypto.randomUUID()+'.'+img.type;
  await saveImage(key,img);
  row={kind,id:crypto.randomUUID(),name,detail,image:'/'+key};
  description='ภาพใต้สไลด์หลัก · '+name
 }else if(kind==='strip-settings'){
  const settings=stripSettings(data);
  if(!settings||!Array.isArray(data.items)||!Array.isArray(data.remove))return reply('ตรวจสอบข้อความ ขนาด และรูปแบบภาพ',400);
  const current=catalog.strip,ids=new Set(current.images.map(i=>i.id));
  if(data.revision!==current.revision)return reply('มีการแก้ไขชุดภาพนี้ กรุณาเปิดใหม่ก่อนบันทึก',409);
  const items=[];
  for(const item of data.items){
   if(!item||!ids.delete(item.id))return reply('รายการภาพเปลี่ยนแล้ว กรุณาโหลดใหม่',409);
   if(typeof item.name!=='string'||!item.name.trim()||item.name.length>80||
      typeof item.detail!=='string'||item.detail.length>1200)return reply('กรุณาตรวจสอบชื่อและคำอธิบายภาพ',400);
   items.push({id:item.id,name:item.name.trim(),detail:item.detail.trim()})
  }
  const removed=[];
  for(const id of data.remove){
   if(!ids.delete(id))return reply('รายการภาพที่จะลบไม่ถูกต้อง',409);
   removed.push({id,key:crypto.randomUUID()})
  }
  if(ids.size)return reply('มีภาพเพิ่มเข้ามา กรุณาโหลดใหม่',409);
  row={kind,settings,items,removed,revision:crypto.randomUUID()};
  description=(settings.enabled?'เปิด':'ปิด')+' · '+items.length+' รูป · ย้ายลงถังขยะ '+removed.length+' รูป'
 }else if(kind==='favicon'){
  if(data.remove===true){row={kind,favicon:''};description='ใช้แฟวิคอนเริ่มต้น'}
  else{
   if(!multipart||!(data.image instanceof Blob)||data.image.size>2*1024*1024)return reply('แฟวิคอนต้องเป็นรูป PNG / JPG / WebP ไม่เกิน 2 MB',400);
   const img=await decodeImage(data.image);if(!img)return reply('ไฟล์แฟวิคอนไม่ถูกต้อง',400);
   const key='media/'+crypto.randomUUID()+'.'+img.type;await bucket.put(key,img.bytes);
   row={kind,favicon:'/'+key};description='แก้ไขแฟวิคอนแยกจากโลโก้';
  }
 }else if(kind==='section-lock'){
  const section=catalog.sections.find(s=>s.id===data.id);
  if(!section)return reply('ไม่พบเมนู',404);
  if(typeof data.locked!=='boolean')return reply('สถานะการล็อกไม่ถูกต้อง',400);
  row={kind,id:section.id,locked:data.locked};description=section.name+' · '+(data.locked?'ปิดการแก้ไข':'เปิดการแก้ไข');
 }else if(kind==='section-order'){
  const parentId=data.parentId||'';
  if(typeof parentId!=='string'||(parentId&&!catalog.sections.some(s=>s.id===parentId&&!s.parentId)))return reply('ไม่พบเมนูหลัก',404);
  const siblings=catalog.sections.filter(s=>(s.parentId||'')===parentId).map(s=>s.id);
  if(!Array.isArray(data.ids)||data.ids.length!==siblings.length||new Set(data.ids).size!==siblings.length||data.ids.some(id=>!siblings.includes(id))||!Array.isArray(data.previous)||JSON.stringify(data.previous)!==JSON.stringify(siblings))return reply('รายการเมนูเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ก่อนจัดลำดับ',409);
  row={kind,parentId,ids:data.ids};description=parentId||'เมนูหลัก';
 }else if(kind==='photo-detail'){
  const section=catalog.sections.find(s=>s.id===data.id),image=section?.images.find(i=>i.src===data.image);
  if(!image)return reply('ไม่พบรูปในหมวดนี้',404);
  if(typeof data.detail!=='string')return reply('ตรวจสอบคำอธิบาย',400);
  row={kind,id:section.id,image:image.src,detail};description=section.name+' · '+(image.caption||'รูปภาพ')
 }else if(kind==='section-photo-order'){
  const section=catalog.sections.find(s=>s.id===data.id);
  if(!section)return reply('ไม่พบเมนู',404);
  const current=new Set(section.images.map(i=>i.src));
  if(!Array.isArray(data.images)||data.images.length!==current.size||new Set(data.images).size!==current.size||data.images.some(src=>typeof src!=='string'||!current.has(src))){
   return reply('รายการรูปเปลี่ยนแล้ว กรุณาเปิดหมวดใหม่ก่อนจัดลำดับ',409)
  }
  row={kind,id:section.id,images:data.images};description=section.name+' · '+data.images.length+' รูป'
 }else if(kind==='slide-order'){
  const current=new Set(catalog.slides.map(s=>s.id));
  if(!Array.isArray(data.ids)||data.ids.length!==current.size||new Set(data.ids).size!==current.size||data.ids.some(id=>typeof id!=='string'||!current.has(id))){
   return reply('รายการสไลด์เปลี่ยนแล้ว กรุณารีเฟรชก่อนจัดลำดับ',409)
  }
  row={kind,ids:data.ids};description='สไลด์หน้าแรก · '+data.ids.length+' รูป'
 }else if(kind==='mobile-display'){
  const keys=['eyebrow','title','description','button'];
  const sizes=data.sizes===null?null:(data.sizes&&!keys.some(k=>!validMobileScale(data.sizes[k]))?Object.fromEntries(keys.map(k=>[k,data.sizes[k]])):undefined);
  if(sizes===undefined)return reply('เลือกขนาดตัวอักษรบนมือถือระหว่าง 30 ถึง 300%',400);
  const slideHome=data.slideHome===null||data.slideHome===undefined?null:(validScale(data.slideHome)?data.slideHome:undefined);
  if(slideHome===undefined)return reply('เลือกขนาดรูปสไลด์บนมือถือระหว่าง 40 ถึง 300%',400);
  const columns=data.columns===1||data.columns===2?data.columns:undefined;
  if(columns===undefined)return reply('เลือกจำนวนคอลัมน์บนมือถือ 1 หรือ 2 คอลัมน์',400);
  const navSingleLine=data.navSingleLine===undefined?false:(typeof data.navSingleLine==='boolean'?data.navSingleLine:undefined);
  if(navSingleLine===undefined)return reply('ตรวจสอบรูปแบบแถบเมนูบนมือถือ',400);
  const navInlineBrand=data.navInlineBrand===undefined?false:(typeof data.navInlineBrand==='boolean'?data.navInlineBrand:undefined);
  if(navInlineBrand===undefined)return reply('ตรวจสอบตำแหน่งแถบเมนูบนมือถือ',400);
  const navFontSize=data.navFontSize===undefined?100:(Number.isInteger(data.navFontSize)&&data.navFontSize>=50&&data.navFontSize<=200?data.navFontSize:undefined);
  if(navFontSize===undefined)return reply('เลือกขนาดตัวอักษรเมนูบนมือถือระหว่าง 50 ถึง 200%',400);
  const brandFontSize=data.brandFontSize===undefined?100:(Number.isInteger(data.brandFontSize)&&data.brandFontSize>=50&&data.brandFontSize<=250?data.brandFontSize:undefined);
  if(brandFontSize===undefined)return reply('เลือกขนาดชื่อแบรนด์บนมือถือระหว่าง 50 ถึง 250%',400);
  row={kind,mobile:{sizes,slideHome,columns,navSingleLine,navInlineBrand,navFontSize,brandFontSize}};description='การแสดงผลบนมือถือ'
 }else if(kind==='theme'){
  const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v.trim());
  const font=typeof data.font==='string'&&allowedThaiFonts.includes(data.font.trim())?data.font.trim():null;
  if(!font)return reply('กรุณาเลือกฟอนต์ภาษาไทยที่รองรับ',400);
  const preset=typeof data.preset==='string'&&data.preset.trim().length<=40?data.preset.trim():'custom';
  const colorKeys=['bg','heroBg','heroEnd','surface','primary','primaryInk','ink','border'];
  if(colorKeys.some(k=>!hex(data[k])))return reply('กรุณาระบุรหัสสีแบบ Hex ให้ถูกต้อง เช่น #fafaf6',400);
  const intensityKeys=['menuIntensity','submenuIntensity'];
  const intensities=Object.fromEntries(intensityKeys.map(k=>[k,data[k]===undefined?(catalog.theme[k]??100):data[k]]));
  if(Object.values(intensities).some(v=>!Number.isInteger(v)||v<0||v>100))return reply('ความเข้มเมนูต้องเป็นตัวเลขระหว่าง 0 ถึง 100',400);
  row={kind,theme:{preset,font,...intensities,...Object.fromEntries(colorKeys.map(k=>[k,data[k].trim().toLowerCase()]))}};description='ธีมและฟอนต์ · '+font
 }else if(kind==='slide-sizes'){
  if(!validScale(data.home)||!validScale(data.galleries))return reply('เลือกขนาดระหว่าง 40 ถึง 300%',400);
  const validDim=v=>Number.isInteger(v)&&v>=120&&v<=640;
  const width=data.width===undefined?(catalog.slideSizes.width??280):data.width;
  const height=data.height===undefined?(catalog.slideSizes.height??210):data.height;
  if(!validDim(width)||!validDim(height))return reply('ระบุความกว้างและความสูงภาพสไลด์ระหว่าง 120 ถึง 640 พิกเซล',400);
  const orientation=data.orientation===undefined?(width===height?'square':width>height?'landscape':'portrait'):(['landscape','portrait','square'].includes(data.orientation)?data.orientation:null);
  if(!orientation)return reply('กรุณาเลือกแนวภาพสไลด์ให้ถูกต้อง',400);
  const fit=data.fit===undefined?(catalog.slideSizes.fit??'cover'):(['cover','contain'].includes(data.fit)?data.fit:null);
  if(!fit)return reply('กรุณาเลือกรูปแบบการแสดงภาพในกรอบให้ถูกต้อง',400);
  row={kind,sizes:{home:data.home,galleries:data.galleries,orientation,width,height,fit}};description='ขนาดรูปสไลด์ · '+width+'×'+height+'px'
 }else if(kind==='seo'){
  let seo;try{seo=validateSeo(data)}catch(error){return reply(error.message,400)}
  if(seo.shareImage.startsWith('/media/')&&!mediaIn(catalog,new Map()).has(seo.shareImage))return reply('เลือกรูปที่ยังอยู่ในคลังร้าน',400);
  row={kind,seo};description='ตั้งค่า SEO หน้าแรก · '+(seo.enabled?'เปิดใช้':'เตรียมข้อมูล');
 }else if(kind==='footer'){
  if(typeof data.name!=='string'||data.name.length>120||typeof data.description!=='string'||data.description.length>1200)return reply('ตรวจสอบข้อความส่วนท้ายเว็บไซต์',400);
  row={kind,footer:{name:data.name.trim(),description:data.description.trim()}};description='ส่วนท้ายเว็บไซต์'
 }else if(kind==='hero'){
  const limits={eyebrow:100,title:160,description:1200,button:80};
  if(Object.entries(limits).some(([key,max])=>typeof data[key]!=='string'||data[key].length>max))return reply('ตรวจสอบความยาวข้อความ',400);
  if(data.brand!==undefined&&(typeof data.brand!=='string'||data.brand.length>100))return reply('ตรวจสอบชื่อแบรนด์',400);
  for(const [key,max] of [['logoWidth',480],['logoMobileWidth',280]])if(data[key]!==undefined&&(!Number.isInteger(data[key])||data[key]<40||data[key]>max))return reply('ขนาดโลโก้ไม่อยู่ในช่วงที่กำหนด',400);
  let logo=data.removeLogo?'':(catalog.hero?.logo||'');
  if(data.image){
   const img=await decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูปโลโก้แบบ JPG, PNG หรือ WebP',400);
   const key='media/'+crypto.randomUUID()+'.'+img.type;
   await saveImage(key,img);
   logo='/'+key
  }
  row={kind,hero:{...Object.fromEntries(Object.keys(limits).map(key=>[key,data[key].trim()])),...(data.brand!==undefined?{brand:data.brand.trim()}:{}),logo}};description='ข้อความหน้าแรก'
  for(const key of ['logoWidth','logoMobileWidth'])if(data[key]!==undefined)row.hero[key]=data[key];
  if(data.sizes!==undefined){
   if(!data.sizes||Object.keys(limits).some(k=>!validScale(data.sizes[k])))return reply('เลือกขนาดระหว่าง 40 ถึง 300%',400);
   row.hero.sizes=Object.fromEntries(Object.keys(limits).map(k=>[k,data.sizes[k]]))
  }
  if(data.decorations!==undefined){
   if(!data.decorations||Object.keys(limits).some(k=>!data.decorations[k]||['italic','underline'].some(flag=>typeof data.decorations[k][flag]!=='boolean')))return reply('รูปแบบข้อความไม่ถูกต้อง',400);
   row.hero.decorations=Object.fromEntries(Object.keys(limits).map(k=>[k,{italic:data.decorations[k].italic,underline:data.decorations[k].underline}]));
  }
  if(data.weights!==undefined){
   if(!data.weights||Object.keys(limits).some(k=>!['normal','bold'].includes(data.weights[k])))return reply('เลือกความหนาตัวอักษรให้ถูกต้อง',400);
   row.hero.weights=Object.fromEntries(Object.keys(limits).map(k=>[k,data.weights[k]]))
  }
 }else if(kind==='collection'){
  const fields=['eyebrow','title','allLabel'];
  if(fields.some(key=>typeof data[key]!=='string'||data[key].length>120)||!data.allLabel.trim())return reply('ตรวจสอบหัวข้อและชื่อปุ่มทั้งหมด (ไม่เกิน 120 ตัวอักษร)',400);
  row={kind,collection:Object.fromEntries(fields.map(key=>[key,data[key].trim()]))};description='หัวข้อคอลเลกชัน'
 }else if(kind==='empty-trash'){
  if(data.confirm!==true||!Array.isArray(data.keys)||!data.keys.every(k=>typeof k==='string'))return reply('กรุณายืนยันรายการที่จะลบ',400);
  const keys=[...new Set(data.keys)].filter(k=>trash.get(k)?.expires>Date.now());
  if(!keys.length)return reply('ถังขยะว่าง',200);
  row={kind,keys};description='ลบถาวร '+keys.length+' รายการ'
 }else if(kind==='restore'){
  const item=trash.get(data.key);
  if(!item||Date.now()>=item.expires)return reply('รายการหมดอายุหรือถูกกู้คืนแล้ว',410);
  if(['section-photo','section-photos'].includes(item.target)&&!catalog.sections.some(s=>s.id===item.id))return reply('กรุณากู้คืนหมวดก่อนกู้คืนรูป',409);
  if(item.target==='section'){
   const root=item.snapshot.entries.find(s=>s.id===item.id);
   if(root.parentId&&!catalog.sections.some(s=>s.id===root.parentId))return reply('กรุณากู้คืนเมนูหลักก่อน',409);
   if(catalog.sections.some(s=>s.name===root.name&&(s.parentId||'')===(root.parentId||'')))return reply('มีเมนูชื่อนี้แล้ว',409)
  }
  if(item.target==='category'&&catalog.categories.includes(item.id))return reply('มีหมวดหมู่ชื่อนี้แล้ว กรุณาเปลี่ยนชื่อก่อนกู้คืน',409);
  if(item.target==='photo'&&!catalog.products.some(p=>p.id===item.id))return reply('กรุณากู้คืนสินค้าก่อนกู้คืนรูป',409);
  if(item.target==='user'&&users.has(item.id))return reply('บัญชีนี้มีสิทธิ์อยู่แล้ว',409);
  row={kind,key:item.key,id:item.id,...(item.target==='user'?{account:item.id,role:item.snapshot.role}:{})};description=item.label
 }else if(kind==='local-user'){
  if(local&&local.username===String(data.username).toLowerCase())return reply('ใช้บัญชีแอดมินอื่นเพื่อแก้ไขบัญชีนี้',403);
  const error=await writeAccount(bucket,data);if(error)return reply(error,400);
  row={kind,id:data.username};description=data.username+' · '+data.role
 }else if(kind==='request-status'){
  if(typeof data.done!=='boolean'||!(await readEvents(bucket,'inquiries/')).some(r=>r.id===data.id))return reply('ไม่พบคำขอ',404);
  row={kind,id:data.id,done:data.done};description=data.id+' · '+(data.done?'ดำเนินการแล้ว':'รอดำเนินการ')
 }else if(kind==='section-content'){
  const section=catalog.sections.find(s=>s.id===data.id);if(!section)return reply('ไม่พบเมนู',404);
  if(!['text','gallery','both','motion'].includes(data.layout)||typeof data.text!=='string'||data.text.length>8000)return reply('ตรวจสอบข้อความและรูปแบบ',400);
  if(data.name!==undefined&&(!name||name.length>80))return reply('ตรวจสอบชื่อเมนู',400);
  if(name&&catalog.sections.some(s=>s.id!==section.id&&s.name===name&&(s.parentId||'')===(section.parentId||'')))return reply('มีเมนูนี้แล้ว',409);
  if(['textItalic','textUnderline'].some(k=>data[k]!==undefined&&typeof data[k]!=='boolean'))return reply('รูปแบบข้อความไม่ถูกต้อง',400);
  if(data.textWeight!==undefined&&!['normal','bold'].includes(data.textWeight))return reply('เลือกความหนาข้อความให้ถูกต้อง',400);
  const validSecSize=v=>Number.isInteger(v)&&v>=50&&v<=250;
  if(data.textSize!==undefined&&!validSecSize(data.textSize))return reply('เลือกขนาดข้อความระหว่าง 50 ถึง 250%',400);
  if(data.titleSize!==undefined&&!validSecSize(data.titleSize))return reply('เลือกขนาดชื่อหัวข้อระหว่าง 50 ถึง 250%',400);
  let extras;
  if(data.extras!==undefined||data.image||data.textQrImage||data.removeLineQr||data.removeTextQr){
   const raw=data.extras&&typeof data.extras==='object'?data.extras:{};
   const rawMap=typeof raw.mapUrl==='string'?raw.mapUrl.trim():(section.extras?.mapUrl||'');
   let mapUrl='';
   if(rawMap){
    if(rawMap.length>2000)return reply('ลิงก์ Google Maps ยาวเกินไป',400);
    const srcMatch=rawMap.match(/<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const candidate=(srcMatch?(srcMatch[1]||srcMatch[2]):rawMap).replace(/&amp;/g,'&').trim();
    if(/^https?:\/\//i.test(candidate)){
     let parsed;try{parsed=new URL(candidate)}catch{return reply('ลิงก์ Google Maps ไม่ถูกต้อง',400)}
     const host=parsed.hostname.toLowerCase();
     const isGoogle=/^(?:www\.|maps\.)?google\.(?:com|co\.th)$/.test(host);
     if(parsed.protocol!=='https:'||!isGoogle)return reply('กรุณาใช้ลิงก์จาก Google Maps หรือพิมพ์ชื่อสถานที่/พิกัด',400);
     if(parsed.pathname.startsWith('/maps/embed')||(parsed.pathname.startsWith('/maps')&&parsed.searchParams.get('output')==='embed')){
      mapUrl=parsed.toString()
     }else{
      const q=parsed.searchParams.get('q')||parsed.searchParams.get('query');
      const coords=parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
      const place=parsed.pathname.match(/\/maps\/place\/([^/]+)/);
      const target=q||(coords?coords[1]+','+coords[2]:(place?decodeURIComponent(place[1].replace(/\+/g,' ')):null));
      if(!target)return reply('ไม่พบพิกัดในลิงก์นี้ กรุณาใช้โค้ดฝังแผนที่ (Embed) หรือพิมพ์ชื่อสถานที่/พิกัดแทน',400);
      mapUrl='https://maps.google.com/maps?q='+encodeURIComponent(target)+'&z=16&output=embed'
     }
    }else if(!/[<>]/.test(candidate)){
     mapUrl='https://maps.google.com/maps?q='+encodeURIComponent(candidate)+'&z=16&output=embed'
    }else{
     return reply('รูปแบบโค้ดแผนที่ไม่ถูกต้อง กรุณาวางลิงก์หรือโค้ด <iframe> จาก Google Maps',400)
    }
   }
   const mapTitle=typeof raw.mapTitle==='string'?raw.mapTitle.trim():(section.extras?.mapTitle||'');
   const lineId=typeof raw.lineId==='string'?raw.lineId.trim():(section.extras?.lineId||'');
   const lineLabel=typeof raw.lineLabel==='string'?raw.lineLabel.trim():(section.extras?.lineLabel||'');
   const textQrLabel=typeof raw.textQrLabel==='string'?raw.textQrLabel.trim():(section.extras?.textQrLabel||'');
   let lineUrl=typeof raw.lineUrl==='string'?raw.lineUrl.trim():(section.extras?.lineUrl||'');
   if(mapTitle.length>120||lineId.length>80||lineLabel.length>120||textQrLabel.length>120||lineUrl.length>300)return reply('ข้อความแผนที่หรือ LINE ยาวเกินไป',400);
   if(lineUrl){
    let parsed;try{parsed=new URL(lineUrl)}catch{return reply('ลิงก์ LINE ไม่ถูกต้อง',400)}
    if(parsed.protocol!=='https:'||!/^(?:line\.me|lin\.ee|page\.line\.me|liff\.line\.me)$/.test(parsed.hostname.toLowerCase()))return reply('กรุณาใช้ลิงก์ที่ขึ้นต้นด้วย https://line.me/ หรือ https://lin.ee/',400);
    lineUrl=parsed.toString()
   }
   const position=['top','bottom'].includes(raw.position)?raw.position:(section.extras?.position||'bottom');
   const layout=['side','side-reverse','stacked','center'].includes(raw.layout)?raw.layout:(section.extras?.layout||'side');
   let lineQr=data.removeLineQr?'':(section.extras?.lineQr||'');
   if(data.image){
    const img=await decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูปภาพแบบ JPG, PNG หรือ WebP',400);
    const key='media/'+crypto.randomUUID()+'.'+img.type;
    await saveImage(key,img);
    lineQr='/'+key
   }
   let textQr=data.removeTextQr?'':(section.extras?.textQr||'');
   if(data.textQrImage){
    const img=await decodeImage(data.textQrImage);if(!img)return reply('กรุณาเลือกรูป LINE QR Code แบบ JPG, PNG หรือ WebP',400);
    const key='media/'+crypto.randomUUID()+'.'+img.type;
    await saveImage(key,img);
    textQr='/'+key
   }
   extras=(mapUrl||lineQr||textQr||lineId||lineUrl)?{mapUrl,mapTitle,lineQr,textQr,textQrLabel,lineId,lineUrl,lineLabel,position,layout}:null
  }
  row={kind,id:section.id,name:name||section.name,layout:data.layout,text:data.text,...(data.textWeight?{textWeight:data.textWeight}:{}),...(typeof data.textItalic==='boolean'?{textItalic:data.textItalic}:{}),...(typeof data.textUnderline==='boolean'?{textUnderline:data.textUnderline}:{}),...(data.textSize!==undefined?{textSize:data.textSize}:{}),...(data.titleSize!==undefined?{titleSize:data.titleSize}:{}),...(extras!==undefined?{extras}:{})};description=section.name
 }else if(kind==='section'){
  if(!name||name.length>80)return reply('กรุณาระบุชื่อเมนูไม่เกิน 80 ตัวอักษร',400);
  const parentId=data.parentId||'';
  if(parentId&&!catalog.sections.some(s=>s.id===parentId&&!s.parentId))return reply('ไม่พบเมนูหลัก',404);
  if(catalog.sections.some(s=>s.name===name&&(s.parentId||'')===parentId))return reply('มีเมนูนี้แล้ว',409);
  if(data.layout&&!['text','gallery','both','motion'].includes(data.layout)||data.text!=null&&(typeof data.text!=='string'||data.text.length>8000))return reply('ตรวจสอบข้อความและรูปแบบ',400);
  row={kind,id:crypto.randomUUID(),menuVersion:1,parentId,name,layout:data.layout||'gallery',text:data.text||''}
 }else if(kind==='section-photo'){
  const section=catalog.sections.find(s=>s.id===data.id);
  if(!section)return reply('ไม่พบเมนู',404);
  const caption=typeof data.caption==='string'?data.caption.trim():'';
  if(caption.length>160)return reply('คำบรรยายยาวเกินไป',400);
  const img=await decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
  if(data.uploadId!==undefined&&!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.uploadId))return reply('รหัสการอัปโหลดไม่ถูกต้อง',400);
  const key='media/'+(data.uploadId||crypto.randomUUID())+'.'+img.type;
  if(section.images.some(i=>i.src==='/'+key))return reply('บันทึกแล้ว',200);
  await saveImage(key,img);
  row={kind,id:section.id,caption,detail,image:'/'+key};description=section.name+' · '+(caption||'เพิ่มรูป')
 }else if(kind==='edit'){
  const {target,id}=data;
  const product=catalog.products.find(p=>p.id===id),slide=catalog.slides.find(s=>s.id===id);
  const available={product:!!product,slide:!!slide,category:catalog.categories.includes(id),photo:product?.images.includes(data.previous)};
  if(!Object.hasOwn(available,target)||!available[target])return reply('รายการนี้อาจถูกลบหรือเปลี่ยนไปแล้ว กรุณาเปิดรายการอีกครั้ง',409);
  if(target!=='photo'&&(!name||name.length>80))return reply('กรุณาตรวจสอบชื่อ',400);
  row={kind,target,id};
  if(target==='product'){
   if(data.category!==''&&!catalog.categories.includes(data.category))return reply('ตรวจสอบราคาและหมวดหมู่',400);
   Object.assign(row,{name,price,category:data.category});
   description=[product.name+' → '+name,auditPrice(product.price)+' → '+auditPrice(price),(product.category||'ไม่จัดหมวดหมู่')+' → '+(data.category||'ไม่จัดหมวดหมู่')].join(' · ')
  }else if(target==='category'){
   if(id!==name&&catalog.categories.includes(name))return reply('มีหมวดหมู่นี้แล้ว',409);
   row.name=name;description=id+' → '+name
  }else{
   if(target==='slide'){if(data.detail!==undefined)row.detail=detail;row.name=name;description=slide.name+' → '+name}
   else{row.previous=data.previous;description=product.name}
   if(target==='photo'||data.image){
    const img=await decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
    const key='media/'+crypto.randomUUID()+'.'+img.type;await saveImage(key,img);row.image='/'+key;description+=' · เปลี่ยนรูป'
   }
  }
 }else if(kind==='user'){
  const target=normalizeEmail(data.email);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)||target.length>254||!['admin','viewer','remove'].includes(data.role))return reply('ตรวจสอบอีเมลและสิทธิ์',400);
  if(target===owner||target===email)return reply('เปลี่ยนสิทธิ์บัญชีนี้ไม่ได้',403);
  const prior=users.get(target);
  if(data.role==='remove'&&!prior)return reply('ไม่พบผู้ใช้',404);
  if(data.role===prior)return reply('ผู้ใช้นี้มีสิทธิ์ดังกล่าวอยู่แล้ว',409);
  description=target+' · '+(prior||'ไม่มีสิทธิ์')+' → '+data.role;row={kind,email:target,role:data.role,...(data.role==='remove'?{key:crypto.randomUUID(),previous:prior}:{})}
 }else if(kind==='remove'){
 const product=catalog.products.find(p=>p.id===data.id);
 const section=catalog.sections.find(s=>s.id===data.id);
 const sectionPhoto=section?.images.find(i=>i.src===data.image);
 const exists={'section-photos':!!section?.images.length,'section-photo':!!sectionPhoto,collection:data.id==='catalog'&&!catalog.collection.removed,section:!!section,product:!!product,slide:catalog.slides.some(s=>s.id===data.id),category:catalog.categories.includes(data.id),photo:product?.images.includes(data.image)};
 if(!Object.hasOwn(exists,data.target)||!exists[data.target])return reply('ไม่พบรายการที่เลือก',404);
 description=(data.target==='collection'?catalog.collection.title||'คอลเลกชันเสื้อเชิ้ต':data.target==='section'?section?.name:data.target==='slide'?catalog.slides.find(s=>s.id===data.id)?.name:product?.name)||data.id;
 if(data.target==='section-photos'){
  const images=section.images.map(i=>i.src);
  if(!Array.isArray(data.images)||images.length!==data.images.length||images.some((src,i)=>src!==data.images[i]))return reply('รายการรูปเปลี่ยนแล้ว กรุณาเปิดหมวดใหม่ก่อนยืนยัน',409);
  description=section.name+' · '+images.length+' รูป'
 }
 if(data.target==='section-photo')description=section.name+' · '+(sectionPhoto.caption||'รูปที่ '+(section.images.indexOf(sectionPhoto)+1));
 if(data.target==='photo')description+=' · '+data.image;
 row={kind,key:crypto.randomUUID(),target:data.target,id:data.id,...(data.target==='section-photos'?{images:data.images}:{}),...(['photo','section-photo'].includes(data.target)?{image:data.image}:{})}
 }else if(kind==='category'){if(catalog.categories.includes(name))return reply('มีหมวดหมู่นี้แล้ว',409)}
 else{if(kind==='product'&&!catalog.categories.includes(data.category))return reply('ตรวจสอบราคาและหมวดหมู่',400);
 if(kind==='photo'&&!catalog.products.some(p=>p.id===data.id))return reply('ไม่พบสินค้า',404);
 const img=await decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
 if(kind==='photo')description=catalog.products.find(p=>p.id===data.id).name;
 const key='media/'+crypto.randomUUID()+'.'+img.type;await saveImage(key,img);
 row=kind==='product'?{kind,name,id:crypto.randomUUID(),category:data.category,price,images:['/'+key]}:kind==='slide'?{kind,id:crypto.randomUUID(),name,detail,image:'/'+key}:{kind,id:data.id,image:'/'+key}}
 // Record keys sort by milliseconds, then by random UUID. Keep sequential saves ordered.
 const previousTime=Date.parse(events.at(-1)?.audit?.time);
 const time=new Date(Math.max(Date.now(),(previousTime||0)+1));
 row.audit={time:time.toISOString(),actor:email,actorId:local?.userId||context.userId,ip:context.ip||null,action:['edit','remove'].includes(kind)?kind+'-'+row.target:kind,target:description,recordId:row.id||row.name||row.email};
 await bucket.put('records/'+time.getTime()+'-'+crypto.randomUUID(),JSON.stringify(row));publicSnapshots.delete(bucket);
 if(kind==='strip-image')return privateJson({id:row.id,image:row.image});
 return reply('บันทึกแล้ว',201)
}
