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
async function readEvents(bucket,prefix='records/'){
 const keys=await bucketKeys(bucket,prefix);
 if(prefix!=='records/')return readRows(bucket,keys);
 const start=keys.findLastIndex(k=>k.endsWith('~state'));
 const rows=await readRows(bucket,keys.slice(Math.max(start,0)));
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
function records(rows,trash=new Map()){
 let collection={eyebrow:'SHIRT COLLECTION',title:'คอลเลกชันเสื้อเชิ้ต',allLabel:'ทั้งหมด'};
 const contact={id:'order-contact',name:'ติดต่อสอบถามการสั่งทำ',layout:'text',text:'สอบถามรายละเอียดการสั่งตัดเสื้อหรือขอใบเสนอราคาได้ที่นี่',images:[]};
 const sections=new Map([[contact.id,contact]]);
 const categories=new Set(initialCategories);
 const products=new Map(initialProducts.map(p=>[p.id,{...p,images:[...p.images]}]));
 const slides=new Map([
  ['lookbook',{id:'lookbook',image:'/assets/0.jpg',name:'เสื้อเชิ้ตสำหรับทีมออฟฟิศ'}],
  ['stripe',{id:'stripe',image:'/assets/1.jpg',name:'Oxford Stripe'}],
  ['service',{id:'service',image:'/assets/3.jpg',name:'Service Camp'}]
 ]);
 for(const {audit,...row} of rows){
  if(row.kind==='state'){
   collection={...collection,...row.catalog.collection};
   products.clear();categories.clear();slides.clear();sections.clear();sections.set(contact.id,contact);trash.clear();
   for(const c of row.catalog.categories)categories.add(c);
   for(const p of row.catalog.products)products.set(p.id,{...p,images:[...p.images]});
   for(const s of row.catalog.slides)slides.set(s.id,{...s});
   for(const s of row.catalog.sections)sections.set(s.id,{...s,images:[...s.images]});
   for(const t of row.trash)trash.set(t.key,t)
  }
  if(row.kind==='collection')collection={...collection,...row.collection};
  if(row.kind==='user'&&row.role==='remove'&&row.key)trash.set(row.key,{key:row.key,target:'user',id:row.email,label:row.email,expires:Date.parse(audit.time)+retentionMs,snapshot:{role:row.previous}});
  if(row.kind==='section')sections.set(row.id,{id:row.id,name:row.name,images:[],layout:row.layout||'gallery',text:row.text||''});
  if(row.kind==='section-content'&&sections.has(row.id))Object.assign(sections.get(row.id),{layout:row.layout,text:row.text});
  if(row.kind==='restore'){
   const item=trash.get(row.key);if(!item||Date.parse(audit?.time)>=item.expires)continue;
   const {target,id,snapshot}=item;
   if(target==='product'&&!products.has(id))products.set(id,{...snapshot,category:categories.has(snapshot.category)?snapshot.category:'',images:[...snapshot.images]});
   if(target==='slide'&&!slides.has(id))slides.set(id,{...snapshot});
   if(target==='photo'&&products.has(id)&&!products.get(id).images.includes(snapshot.src))products.get(id).images.splice(snapshot.index,0,snapshot.src);
   if(target==='category'){categories.add(id);for(const pid of snapshot.products){const p=products.get(pid);if(p&&!p.category)p.category=id}}
   trash.delete(row.key)
  }
  if(row.kind==='section-photo')sections.get(row.id)?.images.push({src:row.image,caption:row.caption});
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
   if(row.target==='slide'&&slides.has(row.id)){const slide=slides.get(row.id);slide.name=row.name;if(row.image)slide.image=row.image}
  }
  if(row.kind==='remove'){
   const {target,id,image}=row,p=products.get(id);
   const snapshot=target==='product'&&p?{...p,images:[...p.images]}:target==='slide'?slides.get(id):target==='photo'&&p?{src:image,index:p.images.indexOf(image)}:target==='category'?{products:[...products.values()].filter(p=>p.category===id).map(p=>p.id)}:null;
   if(row.key&&snapshot)trash.set(row.key,{key:row.key,target,id,label:audit?.target||id,expires:Date.parse(audit.time)+retentionMs,snapshot});

   if(row.target==='product')products.delete(row.id);
   if(row.target==='slide')slides.delete(row.id);
   if(row.target==='photo'){const p=products.get(row.id);if(p)p.images=p.images.filter(src=>src!==row.image)}
   if(row.target==='category'){categories.delete(row.id);for(const p of products.values())if(p.category===row.id)p.category=''}
  }
 }
 if([...sections.values()].some(section=>section.id!==contact.id&&section.name===contact.name))sections.delete(contact.id);
 return {collection,sections:[...sections.values()],categories:[...categories],products:[...products.values()],slides:[...slides.values()]}
}
function mediaIn(catalog,trash){
 const urls=new Set();
 for(const p of catalog.products)for(const s of p.images)urls.add(s);
 for(const s of catalog.slides)urls.add(s.image);
 for(const s of catalog.sections)for(const i of s.images)urls.add(i.src);
 for(const t of trash.values()){const s=t.snapshot;if(t.target==='photo')urls.add(s.src);if(t.target==='slide')urls.add(s.image);if(t.target==='product')for(const u of s.images)urls.add(u)}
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
 for(const url of before)if(url?.startsWith('/media/')&&!keep.has(url))await bucket.delete(url.slice(1));
 return {purged:expired.length}
}
function decodeImage(value){if(typeof value!=='string'||value.length>2800000)return;const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(value);if(!match)return;let raw;try{raw=atob(match[2])}catch{return}if(raw.length>2097152)return;
 const sig=match[1]==='jpeg'?raw.startsWith('\xff\xd8\xff'):match[1]==='png'?raw.startsWith('\x89PNG\r\n\x1a\n'):raw.startsWith('RIFF')&&raw.slice(8,12)==='WEBP';if(sig)return {type:match[1],bytes:Uint8Array.from(raw,c=>c.charCodeAt(0))}}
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
export async function handle(req,bucket,assets,context={}){
 const url=new URL(req.url),path=url.pathname;
 const maintenance=path==='/api/maintenance';
 if(maintenance){
  if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
  const authorization=req.headers.get('Authorization');
  if(context.maintenanceToken&&authorization==='Bearer '+context.maintenanceToken){
   return privateJson(await purgeExpired(bucket))
  }
 }
 if(path==='/login'&&req.method==='GET')return assets('/login.html');
 if(req.method==='GET'&&path==='/api/catalog')return privateJson(records(await readEvents(bucket)));
 const adminRoute=['/admin','/manage','/admin/classic'].includes(path.replace(/\/$/,''));
 if(['/workspace.html','/classic.html'].includes(path))return reply('',404);
 const protectedRead=adminRoute||['/api/users','/api/requests','/api/trash','/api/local-users','/api/history'].includes(path);
 const check=protectedRead||path==='/api/session'||(req.method==='POST'&&!['/api/inquiry','/api/login','/api/logout'].includes(path));
 const local=check?await localIdentity(req,bucket):null;
 const email=local?'local:'+local.username:normalizeEmail(context.email),owner=normalizeEmail(context.owner);
 const events=check&&(local||context.userId)&&email?await readEvents(bucket):[];
 const users=memberships(events,owner),role=local?local.role:context.userId&&email?users.get(email):null;
 const allowed=role==='owner'||role==='admin';
 if(path==='/api/session'&&req.method==='GET')return privateJson({admin:allowed,local:!!local});
 if(check&&!allowed&&adminRoute){const page=await assets('/login.html');const headers=new Headers(page.headers);headers.set('Cache-Control','private, no-store');return new Response(page.body,{headers})}
 if(check&&!allowed)return new Response('เฉพาะผู้ดูแลร้านที่ลงชื่อเข้าใช้',{status:context.userId?403:401,headers:{'Content-Type':'text/plain;charset=UTF-8','Cache-Control':'private, no-store'}});
 if(maintenance){
  if(req.headers.get('Origin')!==url.origin)return reply('ไม่มีสิทธิ์',403);
  return privateJson(await purgeExpired(bucket))
 }
 if(req.method==='GET'&&path==='/api/local-users')return privateJson((await readEvents(bucket,'accounts/')).map(({username,role})=>({username,role})));
 if(req.method==='GET'&&path==='/api/trash'){
  const trash=new Map();records(events,trash);return privateJson([...trash.values()].filter(t=>Date.now()<t.expires).map(({snapshot,...item})=>item).reverse())
 }
 if(req.method==='GET'&&path==='/api/requests'){
  const status=new Map(events.filter(e=>e.kind==='request-status').map(e=>[e.id,e.done]));
  return privateJson((await readEvents(bucket,'inquiries/')).reverse().map(r=>({...r,done:status.get(r.id)===true})))
 }
 if(req.method==='GET'&&path==='/api/users')return privateJson([...users].map(([email,role])=>({email,role})));
 if(req.method==='GET'&&path==='/api/history')return privateJson(events.filter(e=>e.audit).reverse().map(e=>e.audit));
 if(req.method==='GET'&&adminRoute){
  const response=await assets(path.replace(/\/$/,'')==='/admin/classic'?'/classic.html':'/workspace.html');const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');
  return new Response(response.body,{status:response.status,headers})
 }
 if(req.method==='GET'){if(/^\/media\/[\w-]+\.(jpeg|png|webp)$/.test(path)){const active=records(await readEvents(bucket));if(!mediaIn(active,new Map()).has(path))return reply('',404);const obj=await bucket.get(path.slice(1));return obj?new Response(obj.body,{headers:{'Content-Type':'image/'+path.split('.').pop(),'X-Content-Type-Options':'nosniff'}}):reply('',404)}return assets(path)}
 if(req.method!=='POST'||!['/api/collection','/api/product','/api/category','/api/photo','/api/slide','/api/remove','/api/user','/api/edit','/api/inquiry','/api/section','/api/section-photo','/api/section-content','/api/login','/api/logout','/api/local-user','/api/restore','/api/request-status'].includes(path))return reply('',404);
 if(req.headers.get('Origin')!==url.origin)return reply('ไม่มีสิทธิ์',403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply('',415);
 const stream=req.body?.getReader();if(!stream)return reply('',400);let size=0,chunks=[];while(true){const {value,done}=await stream.read();if(done)break;size+=value.length;if(size>(path==='/api/inquiry'?12000:2850000)){await stream.cancel();return reply('รูปใหญ่เกินกำหนด',413)}chunks.push(value)}
 let data;try{data=JSON.parse(await new Blob(chunks).text())}catch{return reply('ข้อมูลไม่ถูกต้อง',400)}if(!data||typeof data!=='object')return reply('',400);
 if(path==='/api/login')return localLogin(req,bucket,data,context.ip);
 if(path==='/api/logout')return localLogout(req,bucket);
 if(path==='/api/inquiry'){
  const clean=(key,max)=>typeof data[key]==='string'&&data[key].trim().length<=max?data[key].trim():'';
  const items=clean('items',1500),org=clean('org',160),contact=clean('contact',200),quantity=data.quantity;
  if(!items||!org||!contact||!Number.isSafeInteger(quantity)||quantity<1)return reply('กรุณากรอกรายการ จำนวน ชื่อองค์กร และช่องทางติดต่อให้ครบ',400);
  const id=crypto.randomUUID(),time=new Date();
  await bucket.put('inquiries/'+time.getTime()+'-'+id,JSON.stringify({id,time:time.toISOString(),items,org,contact,quantity}));
  return privateJson({id})
 }
 const kind=path.split('/').pop(),name=typeof data.name==='string'?data.name.trim():'';const trash=new Map(),catalog=records(events,trash);
 if(['category','slide','product'].includes(kind)&&(!name||name.length>80))return reply('กรุณาตรวจสอบชื่อ',400);
 const price=data.price===''?null:data.price??null;
 if((kind==='product'||(kind==='edit'&&data.target==='product'))&&price!==null&&(!Number.isSafeInteger(price)||price<1))return reply('กรุณาระบุราคาเป็นจำนวนเต็มบวก หรือเว้นว่าง',400);
 let row={kind,name};
 let description=name;
 if(kind==='collection'){
  const fields=['eyebrow','title','allLabel'];
  if(fields.some(key=>typeof data[key]!=='string'||data[key].length>120)||!data.allLabel.trim())return reply('ตรวจสอบหัวข้อและชื่อปุ่มทั้งหมด (ไม่เกิน 120 ตัวอักษร)',400);
  row={kind,collection:Object.fromEntries(fields.map(key=>[key,data[key].trim()]))};description='หัวข้อคอลเลกชัน'
 }else if(kind==='restore'){
  const item=trash.get(data.key);
  if(!item||Date.now()>=item.expires)return reply('รายการหมดอายุหรือถูกกู้คืนแล้ว',410);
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
  row={kind,id:section.id,layout:data.layout,text:data.text};description=section.name
 }else if(kind==='section'){
  if(!name||name.length>80)return reply('กรุณาระบุชื่อเมนูไม่เกิน 80 ตัวอักษร',400);
  if(name==='คอลเลกชัน'||catalog.sections.some(s=>s.name===name))return reply('มีเมนูนี้แล้ว',409);
  if(data.layout&&!['text','gallery','both','motion'].includes(data.layout)||data.text!=null&&(typeof data.text!=='string'||data.text.length>8000))return reply('ตรวจสอบข้อความและรูปแบบ',400);
  row={kind,id:crypto.randomUUID(),name,layout:data.layout||'gallery',text:data.text||''}
 }else if(kind==='section-photo'){
  const section=catalog.sections.find(s=>s.id===data.id);
  if(!section)return reply('ไม่พบเมนู',404);
  const caption=typeof data.caption==='string'?data.caption.trim():'';
  if(caption.length>160)return reply('คำบรรยายยาวเกินไป',400);
  const img=decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
  const key='media/'+crypto.randomUUID()+'.'+img.type;await bucket.put(key,img.bytes);
  row={kind,id:section.id,caption,image:'/'+key};description=section.name+' · '+(caption||'เพิ่มรูป')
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
   if(target==='slide'){row.name=name;description=slide.name+' → '+name}
   else{row.previous=data.previous;description=product.name}
   if(target==='photo'||data.image){
    const img=decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
    const key='media/'+crypto.randomUUID()+'.'+img.type;await bucket.put(key,img.bytes);row.image='/'+key;description+=' · เปลี่ยนรูป'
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
 const exists={product:!!product,slide:catalog.slides.some(s=>s.id===data.id),category:catalog.categories.includes(data.id),photo:product?.images.includes(data.image)};
 if(!Object.hasOwn(exists,data.target)||!exists[data.target])return reply('ไม่พบรายการที่เลือก',404);
 description=(data.target==='slide'?catalog.slides.find(s=>s.id===data.id)?.name:product?.name)||data.id;
 if(data.target==='photo')description+=' · '+data.image;
 row={kind,key:crypto.randomUUID(),target:data.target,id:data.id,...(data.target==='photo'?{image:data.image}:{})}
 }else if(kind==='category'){if(catalog.categories.includes(name))return reply('มีหมวดหมู่นี้แล้ว',409)}
 else{if(kind==='product'&&!catalog.categories.includes(data.category))return reply('ตรวจสอบราคาและหมวดหมู่',400);
 if(kind==='photo'&&!catalog.products.some(p=>p.id===data.id))return reply('ไม่พบสินค้า',404);
 const img=decodeImage(data.image);if(!img)return reply('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่ถูกต้อง',400);
 if(kind==='photo')description=catalog.products.find(p=>p.id===data.id).name;
 const key='media/'+crypto.randomUUID()+'.'+img.type;await bucket.put(key,img.bytes);
 row=kind==='product'?{kind,name,id:crypto.randomUUID(),category:data.category,price,images:['/'+key]}:kind==='slide'?{kind,id:crypto.randomUUID(),name,image:'/'+key}:{kind,id:data.id,image:'/'+key}}
 const time=new Date();
 row.audit={time:time.toISOString(),actor:email,actorId:local?.userId||context.userId,ip:context.ip||null,action:['edit','remove'].includes(kind)?kind+'-'+row.target:kind,target:description,recordId:row.id||row.name||row.email};
 await bucket.put('records/'+time.getTime()+'-'+crypto.randomUUID(),JSON.stringify(row));return reply('บันทึกแล้ว',201)
}
