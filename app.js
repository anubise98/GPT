const $=id=>document.getElementById(id);
const modal=$('modal'), panel=$('panel');
const adminLayout=document.body.dataset.admin;
const workspace=adminLayout==='workspace';
if(!adminLayout){
 const header=document.querySelector('header');
 new ResizeObserver(()=>document.documentElement.style.setProperty('--header-height',header.offsetHeight+'px')).observe(header);
}
let data, filter='',isAdmin=false;
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function btn(label,action){const n=el('button',label);n.type='button';n.onclick=action;return n}
function photo(src,alt,cl){if(!src){const empty=el('span','ยังไม่มีรูปสินค้า');empty.className='placeholder';return empty}const n=el('img');n.src=src;n.alt=alt;n.className=cl||'';return n}
function openPanel(title){panel.replaceChildren(el('h2',title));$('msg').textContent='';if(!workspace&&!modal.open)modal.showModal()}
document.querySelector('.close')?.addEventListener('click',()=>modal.close());
async function refresh(){const r=await fetch('/api/catalog');if(!r.ok)throw Error('โหลดแคตตาล็อกไม่สำเร็จ');data=await r.json();if(!data.categories.includes(filter))filter='';if(!workspace){render();renderHero();renderSections()}}
function render(){
 for(const [id,key] of [['collectionEyebrow','eyebrow'],['collectionTitle','title']]){
  const heading=$(id);
  if(heading){heading.textContent=data.collection[key];heading.hidden=!data.collection[key];}
 }
 const filters=$('filters'),grid=$('grid');filters.replaceChildren();grid.replaceChildren();for(const c of ['',...data.categories]){const n=btn(c||data.collection.allLabel,()=>{filter=c;render()});n.setAttribute('aria-pressed',filter===c);filters.append(n)}
for(const p of data.products.filter(p=>!filter||p.category===filter)){const n=btn('',()=>detail(p));n.className='card';n.append(photo(p.images[0],p.name),el('b',p.name),el('span',productSummary(p)));grid.append(n)}$('loadStatus').textContent=grid.children.length?'':'ยังไม่มีสินค้าในหมวดหมู่นี้'}
function productSummary(p,perUnit=false){
 const category=p.category||'ยังไม่จัดหมวดหมู่';
 if(p.price==null)return category;
 return category+' · ฿'+p.price.toLocaleString('th-TH')+(perUnit?' / ตัว':'')
}
function priceField(form){
 const input=field(form,'ราคาต่อตัว (บาท) · เว้นว่างได้','number');
 input.required=false;input.min=1;return input
}
function detail(p){openPanel(p.name);const hero=photo(p.images[0],p.name,'detailimg');panel.append(hero);if(p.images.length>1){const strip=el('div');p.images.forEach((src,i)=>{const b=btn('ภาพ '+(i+1),()=>hero.src=src);strip.append(b)});panel.append(strip)}panel.append(el('div',productSummary(p,true)),btn('ขอใบเสนอราคา',()=>quote(p.name)))}
function field(form,label,type,options){const l=el('label',label),n=el(options?'select':'input');if(options)for(const value of options)n.append(el('option',value));else n.type=type;n.required=true;l.append(n);form.append(l);return n}
const sectionGalleries=[];
function renderSections(){
 for(const dispose of sectionGalleries.splice(0))dispose();
 const links=$('menuLinks'),sections=$('sections');sections.replaceChildren();
 if(adminLayout)links.replaceChildren();
 const navLink=(id,name)=>{const a=el('a',name);a.href='#'+id;links.append(a)};
 if(adminLayout)navLink('catalog','คอลเลกชัน');
 else {
  for(const link of links.querySelectorAll('a:not([href="#contact"])')){
   const entry=data.sections.find(item=>item.name.trim()===link.textContent);
   const fabric=link.textContent==='ผ้าตัดเสื้อ';
   link.hash=entry?'gallery-'+entry.id:fabric?'fabrics':'catalog';
   if(fabric)$('fabrics').hidden=!!entry;
  }
 }
 for(const entry of data.sections){
  const section=el('section');section.id='gallery-'+entry.id;section.className='wrap catalog portfolio';
  const contact=!adminLayout&&entry.name==='ติดต่อสอบถามการสั่งทำ';
  const container=contact?$('contactContent'):sections;
  if(contact){container.replaceChildren();section.className='';}
  if(adminLayout)navLink(section.id,entry.name);
  section.append(el('h2',entry.name));
  if(entry.layout==='motion'){
   const gallery=el('figure');gallery.className='arc-gallery collection-slider';gallery.tabIndex=0;section.append(gallery);container.append(section);
   const images=entry.images.map(item=>({image:item.src,name:item.caption||entry.name}));
   sectionGalleries.push(mountGallery(gallery,images,entry.name));continue
  }
  const grid=el('div');grid.className='grid';section.append(grid);
  if(entry.layout==='text'||entry.layout==='both'){const copy=el('p',entry.text);copy.className='request-detail';section.insertBefore(copy,grid)}
  for(const item of entry.layout==='text'?[]:entry.images){const figure=el('figure');figure.append(photo(item.src,item.caption||entry.name));if(item.caption)figure.append(el('figcaption',item.caption));grid.append(figure)}
  container.append(section)
 }
}
function quote(name=''){
 openPanel('ขอใบเสนอราคา');const f=el('form');f.className='panel';panel.append(f);
 const label=el('label','รายการที่ต้องการ'),items=el('textarea');items.required=true;items.maxLength=1500;items.rows=3;items.value=name;label.append(items);f.append(label);
 const qty=field(f,'จำนวนรวม (ตัว)','number');qty.min=1;
 const org=field(f,'ชื่อผู้ติดต่อหรือองค์กร','text'),contact=field(f,'อีเมลหรือเบอร์โทรสำหรับติดต่อกลับ','text');org.maxLength=160;contact.maxLength=200;
 const save=el('button','ขอใบเสนอราคา');f.append(save);
 f.onsubmit=async e=>{
  e.preventDefault();if(save.disabled)return;save.disabled=true;
  try{
   const r=await fetch('/api/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:items.value,quantity:qty.valueAsNumber,org:org.value,contact:contact.value})});
   if(!r.ok)throw Error(await r.text());const result=await r.json();
   openPanel('ส่งคำขอใบเสนอราคาแล้ว');panel.append(el('p','เลขอ้างอิง '+result.id.slice(0,8)),btn('ปิด',()=>modal.close()))
  }catch(err){$('msg').textContent=err.message;save.disabled=false}
 }
}
function menuContentFields(form){
 const labels={gallery:'แกลเลอรีรูปภาพ',text:'ข้อความ',both:'ข้อความและรูปภาพ',motion:'แกลเลอรีภาพเคลื่อนไหว'};
 const layout=field(form,'รูปแบบการแสดงผล','',Object.values(labels));for(const [i,key] of Object.keys(labels).entries())layout.options[i].value=key;
 const label=el('label','ข้อความที่แสดงบนหน้าเว็บ'),text=el('textarea');text.rows=5;text.maxLength=8000;text.placeholder='ชื่อร้าน\nที่อยู่\nโทรศัพท์\nอีเมล';label.append(text);form.append(label);
 layout.onchange=()=>{label.hidden=['gallery','motion'].includes(layout.value)};layout.onchange();
 return {layout,text}
}
function collectionPanel(){
 const form=el('form');form.className='panel';panel.append(form);
 form.append(el('p','เว้นว่างเพื่อลบหัวข้อออกจากหน้าร้าน และกรอกใหม่เพื่อเพิ่มกลับ'));
 const inputs={};
 for(const [key,label] of [['eyebrow','หัวข้อย่อยด้านบน'],['title','หัวข้อคอลเลกชัน'],['allLabel','ชื่อปุ่มรวมสินค้า']]){
  const input=field(form,label,'text');input.value=data.collection[key];input.maxLength=120;
  input.required=key==='allLabel';inputs[key]=input;
 }
 const save=el('button','บันทึกหัวข้อ');form.append(save);
 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{await mutate('collection',Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value])),'collection')}
  catch(error){$('msg').textContent=error.message;save.disabled=false}
 };
 panel.append(el('h3','หมวดหมู่ย่อย'));
 const add=el('form');add.className='panel';panel.append(add);
 const name=field(add,'ชื่อหมวดหมู่ใหม่','text');name.maxLength=80;
 const create=el('button','เพิ่มหมวดหมู่');add.append(create);
 add.onsubmit=async e=>{
  e.preventDefault();create.disabled=true;
  try{await mutate('category',{name:name.value},'collection')}
  catch(error){$('msg').textContent=error.message;create.disabled=false}
 };
 panel.append(el('p','เมื่อลบหมวดหมู่ สินค้ายังคงอยู่ในหน้ารวมสินค้า'));
 for(const id of data.categories)removeRow('collection',id,{target:'category',id});
}
function menuPanel(){
 const create=el('form');create.className='panel';panel.append(create);
 const name=field(create,'ชื่อเมนูใหม่','text');name.placeholder='ผลงานของเรา';name.maxLength=80;
 const fields=menuContentFields(create);const add=el('button','เพิ่มเมนู');create.append(add);
 create.onsubmit=async e=>{e.preventDefault();add.disabled=true;try{await mutate('section',{name:name.value,layout:fields.layout.value,text:fields.text.value},'menus')}catch(err){$('msg').textContent=err.message;add.disabled=false}};
 if(!data.sections.length)return;
 const edit=el('form');edit.className='panel';panel.append(el('hr'),edit);
 const selected=field(edit,'แก้ไขเนื้อหาเมนู','',data.sections.map(s=>s.name)),settings=menuContentFields(edit);
 selected.onchange=()=>{const s=data.sections[selected.selectedIndex];settings.layout.value=s.layout||'gallery';settings.text.value=s.text||'';settings.layout.onchange()};selected.onchange();
 edit.append(el('button','บันทึกรูปแบบและข้อความ'));edit.onsubmit=async e=>{e.preventDefault();try{await mutate('section-content',{id:data.sections[selected.selectedIndex].id,text:settings.text.value,layout:settings.layout.value},'menus')}catch(err){$('msg').textContent=err.message}};

 const form=el('form');form.className='panel';panel.append(el('hr'),form);
 const menu=field(form,'เพิ่มรูปให้เมนู','',data.sections.map(s=>s.name)),file=fileField(form),caption=field(form,'คำบรรยายภาพ (ถ้ามี)','text');caption.required=false;caption.maxLength=160;
 const save=el('button','เพิ่มรูปในเมนู');form.append(save);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await mutate('section-photo',{id:data.sections[menu.selectedIndex].id,caption:caption.value,image:await readFile(file)},'menus')}catch(err){$('msg').textContent=err.message;save.disabled=false}}
}
function fileField(form){const n=field(form,'รูปสินค้า (JPG, PNG, WebP สูงสุด 2 MB)','file');n.accept='image/jpeg,image/png,image/webp';return n}
async function readFile(n){const f=n.files[0];if(f.size>2097152)throw Error('กรุณาเลือกรูปขนาดไม่เกิน 2 MB');return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(Error('อ่านรูปไม่สำเร็จ'));r.readAsDataURL(f)})}
const adminGroups=[
 ['งานขาย',[['requests','คำขอใบเสนอราคา']]],
 ['สินค้า',[['remove','รายการสินค้าและหมวดหมู่'],['product','เพิ่มสินค้า'],['photo','เพิ่มรูปสินค้า'],['category','เพิ่มหมวดหมู่']]],
 ['หน้าร้าน',[['collection','หัวข้อคอลเลกชันและหมวดหมู่'],['slides','สไลด์หน้าแรก'],['menus','เมนูและเนื้อหา']]],
 ['ดูแลระบบ',[['users','ผู้ใช้งาน'],['trash','ถังขยะ'],['history','ประวัติการแก้ไข']]]
];
function setupNavigation(){
 for(const [group,items] of adminGroups){
  const section=el('section');section.append(el('h2',group));
  for(const [key,label] of items){const link=el('a',label);link.href='#'+key;link.dataset.mode=key;section.append(link)}
  $('adminNav').append(section)
 }
 window.addEventListener('hashchange',()=>admin(location.hash.slice(1)||'requests'))
}
function admin(mode='product'){
 if(!data||!isAdmin)return;
 if(workspace){
  const links=Array.from($('adminNav').querySelectorAll('a'));
  const active=links.find(a=>a.dataset.mode===mode)||links[0];mode=active.dataset.mode;
  for(const a of links){if(a===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  openPanel(active.textContent);document.title=active.textContent+' · Formwork';
  if(location.hash!=='#'+mode)history.replaceState(null,'','#'+mode)
 }else{openPanel('จัดการร้าน');const tabs=el('div');tabs.className='filters';for(const [k,v] of [['collection','หัวข้อคอลเลกชันและหมวดหมู่'],['product','เพิ่มสินค้า'],['photo','เพิ่มรูป'],['category','เพิ่มหมวดหมู่'],['slides','สไลด์หน้าแรก'],['remove','แก้ไข / ลบรายการ'],['trash','ถังขยะ'],['requests','คำขอใบเสนอราคา'],['menus','เมนูหน้าเว็บ'],['users','ผู้ใช้งาน'],['history','ประวัติการแก้ไข']]){const b=btn(v,()=>admin(k));b.setAttribute('aria-pressed',k===mode);tabs.append(b)}panel.append(tabs);}if(mode==='collection')return collectionPanel();if(mode==='menus')return menuPanel();if(['users','history','requests','trash'].includes(mode)){const area=el('section');area.className='panel';panel.append(area);loadManagement(mode,area).catch(err=>area.replaceChildren(el('p',err.message)));return}if(mode==='remove')return removalPanel();if(mode==='slides')return slidePanel();const f=el('form');f.className='panel';panel.append(f);let payload;
if(mode==='category'){const name=field(f,'ชื่อหมวดหมู่','text');name.maxLength=80;payload=()=>({name:name.value})}
if(mode==='product'){const name=field(f,'ชื่อรุ่นเสื้อ','text'),category=field(f,'หมวดหมู่','',data.categories),price=priceField(f),file=fileField(f);name.maxLength=80;payload=async()=>({name:name.value,category:category.value,price:price.value===''?null:price.valueAsNumber,image:await readFile(file)})}
if(mode==='photo'){const item=field(f,'เพิ่มรูปให้สินค้า','',data.products.map(p=>p.name));const file=fileField(f);payload=async()=>({id:data.products[item.selectedIndex].id,image:await readFile(file)})}
const save=el('button','บันทึก');f.append(save);f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const r=await fetch('/api/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(await payload())});if(!r.ok)throw Error(await r.text());await refresh();admin(mode);$('msg').textContent='บันทึกแล้ว'}catch(err){$('msg').textContent=err.message}finally{save.disabled=false}}}
let disposeHero;
function renderHero(){
 const gallery=document.querySelector('.hero .arc-gallery');if(!gallery)return;
 disposeHero?.();gallery.closest('.hero').classList.toggle('no-slides',!data.slides.length);
 disposeHero=mountGallery(gallery,data.slides,'ภาพตัวอย่างเสื้อเชิ้ต')
}
function mountGallery(gallery,items,label){
 const straight=gallery.classList.contains('collection-slider');
 gallery.replaceChildren();gallery.hidden=!items.length;if(!items.length)return ()=>{};
 const track=el('div');track.className='arc-track';gallery.append(track);
 gallery.setAttribute('aria-label',label+' — '+items.map(i=>i.name).join(', '));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),listeners=new AbortController(),options={signal:listeners.signal};
 let frame=0,lastTime=0,offset=0,width=0,spacing=0,half=0,visible=false;
 function paint(){
  const center=Math.floor(track.children.length/2);
  for(let i=0;i<track.children.length;i++){
   const node=track.children[i],slot=i-center;
   const step=slot+Math.floor(offset);
   const x=(slot-offset%1)*spacing,ratio=x/half;
   const item=items[(step%items.length+items.length)%items.length];
   if(node.getAttribute('src')!==item.image)node.src=item.image;
   node.style.transform=straight?'translateX('+x+'px)':'translate3d('+(x-width/2)+'px,'+(ratio*ratio*width*.34)+'px,0) rotate('+(ratio*15)+'deg)'
  }
 }
 function animate(now){
  if(!visible||document.hidden||modal.open||reduced.matches||gallery.matches(':hover, :focus-within')||items.length<2)return;
  if(lastTime)offset=(offset+Math.min(now-lastTime,80)*.00009)%items.length;
  lastTime=now;paint();frame=requestAnimationFrame(animate)
 }
 function resume(){cancelAnimationFrame(frame);lastTime=0;frame=requestAnimationFrame(animate)}
 function resize(){
  half=gallery.clientWidth/2;if(!half)return;
  if(straight){
   const mobile=matchMedia('(max-width:760px)').matches;
   const columns=mobile?2:3,gap=mobile?12:24;
   width=(gallery.clientWidth-gap*(columns-1))/columns;spacing=width+gap;
  }else{width=Math.min(380,Math.max(148,half*.42));spacing=width*1.10}
  gallery.style.setProperty('--card-width',width+'px');
  const slots=items.length===1?1:(straight?2*Math.ceil(gallery.clientWidth/spacing)+3:2*Math.ceil(half/spacing)+5);
  if(track.children.length!==slots){track.replaceChildren();for(let i=0;i<slots;i++){const img=el('img');img.className='arc-card';img.draggable=false;img.alt='';track.append(img)}}
  paint();resume()
 }
 gallery.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();offset=(Math.floor(offset)+(e.key==='ArrowRight'?1:-1)+items.length)%items.length;paint()},options);
 gallery.addEventListener('pointerleave',resume,options);gallery.addEventListener('focusout',resume,options);modal.addEventListener('close',resume,options);document.addEventListener('visibilitychange',resume,options);reduced.addEventListener('change',resume,options);
 const size=new ResizeObserver(resize);size.observe(gallery);
 const view=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;resume()});view.observe(gallery);
 resize();return ()=>{listeners.abort();size.disconnect();view.disconnect();cancelAnimationFrame(frame)}
}
async function mutate(route,body,mode){
 const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok)throw Error(await r.text());await refresh();admin(mode);$('msg').textContent='บันทึกแล้ว'
}
function removeRow(mode,label,body,image){
 const row=el('div');row.className='manage-row';if(image)row.append(photo(image,label));
 row.append(el('span',label),btn('แก้ไข',()=>editItem(mode,label,body,image)),btn('ลบ',()=>{
  row.replaceChildren(el('span','ยืนยันลบ '+label+'?'));
  const ok=btn('ยืนยันลบ',async()=>{ok.disabled=true;try{await mutate('remove',body,mode)}catch(e){$('msg').textContent=e.message;ok.disabled=false}});
  row.append(ok,btn('ยกเลิก',()=>admin(mode)))
 }));panel.append(row)
}
function editItem(mode,label,item,image){
 const {target,id}=item;
 const product=data.products.find(p=>p.id===id);
 openPanel('แก้ไข '+label);
 const form=el('form');form.className='panel';panel.append(form);
 if(image)form.append(photo(image,label,'detailimg'));
 let name,category,price,file;
 if(target!=='photo'){
  name=field(form,target==='slide'?'คำบรรยายภาพ':target==='category'?'ชื่อหมวดหมู่':'ชื่อรุ่นเสื้อ','text');
  name.maxLength=80;name.value=label
 }
 if(target==='product'){
  category=field(form,'หมวดหมู่','',['',...data.categories]);category.required=false;
  category.options[0].value='';category.options[0].textContent='ไม่จัดหมวดหมู่';category.value=product.category;
  price=priceField(form);price.value=product.price??''
 }
 if(target==='slide'||target==='photo'){file=fileField(form);file.required=target==='photo'}
 const save=el('button','บันทึกการแก้ไข');form.append(save,btn('ยกเลิก',()=>admin(mode)));
 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{
   const body={target,id};
   if(name)body.name=name.value;
   if(price){body.price=price.value===''?null:price.valueAsNumber;body.category=category.value}
   if(target==='photo')body.previous=image;
   if(file?.files.length)body.image=await readFile(file);
   await mutate('edit',body,mode)
  }catch(err){$('msg').textContent=err.message;save.disabled=false}
 }
}
function removalPanel(){
 panel.append(el('h3','สินค้า'));for(const p of data.products)removeRow('remove',p.name,{target:'product',id:p.id},p.images[0]);
 panel.append(el('h3','รูปสินค้า'));for(const p of data.products)p.images.forEach((image,i)=>removeRow('remove',p.name+' · ภาพ '+(i+1),{target:'photo',id:p.id,image},image));
 panel.append(el('h3','หมวดหมู่'),el('p','เมื่อลบหมวดหมู่ สินค้าในหมวดนั้นจะยังแสดงในหน้ารวมสินค้า'));
 for(const id of data.categories)removeRow('remove',id,{target:'category',id})
}
function slidePanel(){
 const form=el('form');form.className='panel';panel.append(form);
 const name=field(form,'คำบรรยายภาพ','text');name.maxLength=80;const file=fileField(form),save=el('button','เพิ่มภาพสไลด์');form.append(save);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await mutate('slide',{name:name.value,image:await readFile(file)},'slides')}catch(err){$('msg').textContent=err.message;save.disabled=false}};
 for(const item of data.slides)removeRow('slides',item.name,{target:'slide',id:item.id},item.image)
}
const roles={owner:'เจ้าของร้าน',admin:'แอดมิน',viewer:'ผู้ชม',remove:'ลบสิทธิ์'};
const actions={collection:'แก้ไขหัวข้อคอลเลกชัน','section-content':'แก้ไขข้อความเมนู','local-user':'จัดการบัญชีร้าน','request-status':'เปลี่ยนสถานะคำขอ',restore:'กู้คืนจากถังขยะ',section:'เพิ่มเมนูหน้าเว็บ','section-photo':'เพิ่มรูปในเมนู','edit-product':'แก้ไขสินค้า','edit-category':'แก้ไขหมวดหมู่','edit-photo':'เปลี่ยนรูปสินค้า','edit-slide':'แก้ไขสไลด์',user:'จัดการสิทธิ์ผู้ใช้',product:'เพิ่มสินค้า',category:'เพิ่มหมวดหมู่',photo:'เพิ่มรูปสินค้า',slide:'เพิ่มสไลด์','remove-product':'ลบสินค้า','remove-category':'ลบหมวดหมู่','remove-photo':'ลบรูปสินค้า','remove-slide':'ลบสไลด์'};
async function loadManagement(mode,area){
 const r=await fetch('/api/'+mode,{cache:'no-store'});if(!r.ok)throw Error(await r.text());const rows=await r.json();
 if(mode==='trash'){
  if(!rows.length)area.append(el('p','ถังขยะว่าง'));
  for(const item of rows){const line=el('article');line.append(el('strong',item.label),el('div','กู้คืนได้ถึง '+new Date(item.expires).toLocaleString('th-TH')),btn('กู้คืน',async()=>{try{await mutate('restore',{key:item.key},'trash')}catch(err){$('msg').textContent=err.message}}));area.append(line,el('hr'))}return
 }
 if(mode==='requests'){
  if(!rows.length)area.append(el('p','ยังไม่มีคำขอใบเสนอราคา'));
  for(const row of rows){
   const entry=el('details'),summary=el('summary',row.org+' · '+row.id.slice(0,8)+' · '+(row.done?'ดำเนินการแล้ว':'รอดำเนินการ'));
   entry.className='request-detail';entry.append(summary,el('div',row.items),el('div','จำนวนรวม '+row.quantity+' ตัว'),el('div','ติดต่อกลับ '+row.contact),el('div',new Date(row.time).toLocaleString('th-TH')));
   const label=el('label','ดำเนินการแล้ว'),check=el('input');check.type='checkbox';check.checked=row.done;label.prepend(check);
   check.onchange=async()=>{check.disabled=true;try{await mutate('request-status',{id:row.id,done:check.checked},'requests')}catch(err){check.checked=!check.checked;check.disabled=false;$('msg').textContent=err.message}};
   entry.append(btn('ดาวน์โหลด PDF',async()=>{try{await downloadInquiry(row)}catch(err){$('msg').textContent='สร้าง PDF ไม่สำเร็จ กรุณาลองอีกครั้ง'}}),label);area.append(entry,el('hr'))
  }return
 }
 if(mode==='history'){
  const download=btn('Export Excel',async()=>{
   download.disabled=true;
   try{const {exportAudit}=await import('/audit-export.mjs');await exportAudit(actions)}
   catch(err){$('msg').textContent=err.message||'ส่งออก Excel ไม่สำเร็จ'}
   finally{download.disabled=false}
  });area.append(download);
  if(!rows.length)area.append(el('p','ยังไม่มีประวัติการแก้ไขตั้งแต่เปิดใช้ระบบนี้'));
  for(const entry of rows){const card=el('article');card.append(el('strong',actions[entry.action]||entry.action),el('div',entry.target),el('div',entry.actor+' · '+new Date(entry.time).toLocaleString('th-TH')),el('div','IP '+(entry.ip||'ระบบไม่ได้รับข้อมูล')));area.append(card,el('hr'))}return
 }
 const lr=await fetch('/api/local-users');if(!lr.ok)throw Error(await lr.text());const locals=await lr.json();
 const lf=el('form');lf.className='panel';area.append(el('h3','บัญชีร้าน (Local)'),lf);
 const choose=field(lf,'บัญชี','',['สร้างบัญชีใหม่',...locals.map(a=>a.username)]),username=field(lf,'ชื่อผู้ใช้','text'),password=field(lf,'รหัสผ่าน (อย่างน้อย 12 ตัวอักษร)','password'),lrSelect=field(lf,'สิทธิ์','',['ผู้ชม','แอดมิน']);
 password.autocomplete='new-password';password.minLength=12;password.maxLength=128;username.maxLength=40;
 choose.onchange=()=>{const user=locals[choose.selectedIndex-1];username.value=user?.username||'';username.readOnly=!!user;password.value='';password.required=!user;password.placeholder=user?'เว้นว่างเพื่อใช้รหัสเดิม':'';lrSelect.selectedIndex=user?.role==='admin'?1:0};
 lf.append(el('button','บันทึกบัญชีร้าน'));lf.onsubmit=async e=>{e.preventDefault();try{await mutate('local-user',{create:choose.selectedIndex===0,username:username.value,password:password.value,role:lrSelect.selectedIndex?'admin':'viewer'},'users')}catch(err){$('msg').textContent=err.message}};
 area.append(el('hr'),el('h3','ผู้ใช้ ChatGPT'));const form=el('form');form.className='panel';area.append(form);
 const address=field(form,'อีเมลบัญชี ChatGPT','email'),role=field(form,'สิทธิ์การใช้งาน','',['ผู้ชม','แอดมิน']);
 form.append(el('button','บันทึกสิทธิ์'));
 form.onsubmit=async e=>{e.preventDefault();try{await mutate('user',{email:address.value,role:role.selectedIndex?'admin':'viewer'},'users')}catch(err){$('msg').textContent=err.message}};
 for(const user of rows){const line=el('div');line.className='manage-row';line.append(el('span',user.email+' · '+roles[user.role]));
 if(user.role!=='owner'){line.append(btn('แก้ไข',()=>{address.value=user.email;role.selectedIndex=user.role==='admin'?1:0;role.focus()}),btn('ลบสิทธิ์',()=>{
 line.replaceChildren(el('span','ลบสิทธิ์ '+user.email+'?'),btn('ยืนยัน',async()=>{try{await mutate('user',{email:user.email,role:'remove'},'users')}catch(err){$('msg').textContent=err.message}}),btn('ยกเลิก',()=>admin('users')))
 }))}area.append(line)}
}
async function initialize(){
 if($('quote'))$('quote').onclick=()=>quote();
 if(!adminLayout){await refresh();return}
 const [,session]=await Promise.all([refresh(),fetch('/api/session',{cache:'no-store'}).then(r=>r.json())]);
 isAdmin=session.admin===true;if(!isAdmin){location.replace('/login');return}
 if(session.local){const logout=btn('ออกจากบัญชีร้าน',async()=>{await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});location.assign('/')});(document.getElementById('accountActions')||$('manage').parentNode).append(logout)}
 if(workspace){setupNavigation();admin(location.hash.slice(1)||'requests')}
 else{$('manage').hidden=false;$('manage').onclick=()=>admin();admin()}
}
initialize().catch(err=>($('loadStatus')||$('msg')).textContent=err.message);
