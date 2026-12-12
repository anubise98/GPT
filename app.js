const fontSheet=document.getElementById('storeFont');if(fontSheet)fontSheet.media='all';
const $=id=>document.getElementById(id);
const modal=$('modal'), panel=$('panel');
const adminLayout=document.body.dataset.admin;
const workspace=adminLayout==='workspace';
if(!adminLayout){
 const header=document.querySelector('header');
 const backToTop=$('backToTop');
 function updateBackToTop(){backToTop.hidden=window.scrollY<100}
 window.addEventListener('scroll',updateBackToTop,{passive:true});
 window.addEventListener('pageshow',updateBackToTop);
 updateBackToTop();
 backToTop.addEventListener('click',()=>{
  header.querySelector('.brand').focus({preventScroll:true});
  window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 });
 new ResizeObserver(()=>document.documentElement.style.setProperty('--header-height',header.offsetHeight+'px')).observe(header);
}
let data, filter='',isAdmin=false;
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function btn(label,action){const n=el('button',label);n.type='button';n.onclick=action;return n}
const previewUrl=src=>src?.startsWith('/media/')?src+'?size=preview':src;
async function makePreview(file){
 const bitmap=await createImageBitmap(file);
 try{
  const scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.80));
  if(!blob||blob.type!=='image/webp'||blob.size>1024*1024)throw Error('สร้างรูปตัวอย่างไม่ได้');
  return blob
 }finally{bitmap.close()}
}
function photo(src,alt,cl){if(!src){const empty=el('span','ยังไม่มีรูปสินค้า');empty.className='placeholder';return empty}const n=el('img');n.loading='lazy';n.decoding='async';n.src=cl==='detailimg'?src:previewUrl(src);n.alt=alt;n.className=cl||'';return n}
function openPanel(title){panel.replaceChildren(el('h2',title));$('msg').textContent='';if(!workspace&&!modal.open)modal.showModal()}
document.querySelector('.close')?.addEventListener('click',()=>modal.close());
const brandName=()=>data.hero.brand||data.hero.eyebrow||data.footer.name||'';
function syncFavicon(faviconUrl){
 let link=$('siteFavicon')||document.querySelector('link[rel~="icon"]');
 if(!link){link=el('link');link.id='siteFavicon';link.rel='icon';document.head.append(link)}
 link.href=faviconUrl||'/assets/favicon-default.svg'
}
function renderBrandNode(container,text,logoUrl=data?.hero?.logo){
 container.replaceChildren();
 if(logoUrl){const img=el('img');img.className='brand-logo';img.style.setProperty('--logo-width',(data?.hero?.logoWidth??44)+'px');img.style.setProperty('--logo-mobile-width',(data?.hero?.logoMobileWidth??44)+'px');img.src=logoUrl;img.alt='';container.append(img)}
 container.append(el('span',text))
}
function trackInsight(kind,target,extra={}){
 if(adminLayout||isAdmin)return;
 fetch('/api/insights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,target,...extra}),keepalive:true}).catch(()=>{});
}
const categoryClicks=new Set();
function trackCategory(id){if(!categoryClicks.has(id)){categoryClicks.add(id);trackInsight('category',id)}}
if(!adminLayout)document.addEventListener('click',event=>{
 const link=event.target.closest('a[href]');if(!link)return;
 const url=new URL(link.href,location.href);
 const target=url.protocol==='tel:'?'phone':url.protocol==='mailto:'?'email':/^(line.me|lin.ee|page.line.me|liff.line.me)$/.test(url.hostname)?'line':null;
 if(target)trackInsight('contact',target);
 if(url.origin===location.origin&&url.hash){const id=url.hash.slice(1);const section=data?.sections.find(s=>(s.anchor||'gallery-'+s.id)===id);if(section)trackCategory(section.id)}
});
let visitTracked=false;
async function trackVisit(){
 if(visitTracked||adminLayout)return;visitTracked=true;
 trackInsight('visit',null,{referrer:document.referrer});
 try{
  const r=await fetch('/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)return;
  const info=await r.json();
  const node=$('visitorCounter');
  if(node&&Number.isFinite(info?.total)){
   const formatted=info.total.toLocaleString('en-US');
   const num=node.querySelector('.vc-num');
   if(num)num.textContent=formatted;
   else{
    const strong=el('strong',formatted);strong.className='vc-num';strong.title='ยอดผู้เข้าชมเว็บไซต์';
    node.replaceChildren(strong)
   }
  }
 }catch{}
}
const thaiFonts=[
 ['IBM Plex Sans Thai','IBM Plex Sans Thai · ทันสมัย เรียบหรู อ่านง่าย (ค่าเริ่มต้น)'],
 ['Prompt','Prompt · โมเดิร์น กึ่งทางการ สะอาดตา'],
 ['Kanit','Kanit · คมชัด ทรงพลัง โดดเด่น'],
 ['Noto Sans Thai','Noto Sans Thai · มาตรฐาน Google อ่านสบายตา'],
 ['Sarabun','Sarabun · ทางการ สุภาพ สไตล์องค์กร'],
 ['Mitr','Mitr · โค้งมน นุ่มนวล เป็นกันเอง'],
 ['Anuphan','Anuphan · มินิมอล ร่วมสมัย สไตล์แฟชั่น'],
 ['Chakra Petch','Chakra Petch · เท่ คม ทรงเหลี่ยม สไตล์สปอร์ต']
];
const themePresets=[
 {id:'sage',name:'สตูดิโอเขียวหม่น (ค่าเริ่มต้น)',bg:'#fafaf6',heroBg:'#e6ebdf',heroEnd:'#d6e0d9',surface:'#ffffff',primary:'#163444',primaryInk:'#ffffff',ink:'#152e3b',border:'#cbd1cb'},
 {id:'navy',name:'กรมท่าองค์กร (Corporate Navy)',bg:'#f6f8fb',heroBg:'#e3eaf4',heroEnd:'#d2deee',surface:'#ffffff',primary:'#17345c',primaryInk:'#ffffff',ink:'#10243e',border:'#c5d2e3'},
 {id:'sand',name:'ครีมอบอุ่น (Warm Linen)',bg:'#fbf8f3',heroBg:'#efe6d8',heroEnd:'#e4d6c2',surface:'#ffffff',primary:'#4a3525',primaryInk:'#ffffff',ink:'#2c2017',border:'#d9ccb9'},
 {id:'slate',name:'เทาโมเดิร์น (Minimal Slate)',bg:'#f8f9fa',heroBg:'#e9edf0',heroEnd:'#dce2e7',surface:'#ffffff',primary:'#1f2933',primaryInk:'#ffffff',ink:'#141b22',border:'#cfd7de'},
 {id:'emerald',name:'เขียวมรกตหรู (Royal Emerald)',bg:'#f5faf7',heroBg:'#dff0e6',heroEnd:'#cbe3d5',surface:'#ffffff',primary:'#114b37',primaryInk:'#ffffff',ink:'#0f3326',border:'#bdd6c8'},
 {id:'burgundy',name:'ไวน์แดงพรีเมียม (Burgundy)',bg:'#fbf7f7',heroBg:'#f3e4e6',heroEnd:'#e7d1d4',surface:'#ffffff',primary:'#6b1d2f',primaryInk:'#ffffff',ink:'#35141c',border:'#dec6ca'},
 {id:'ocean',name:'ฟ้าครามสดใส (Ocean Teal)',bg:'#f4fafa',heroBg:'#ddf0f2',heroEnd:'#c9e4e8',surface:'#ffffff',primary:'#0f525c',primaryInk:'#ffffff',ink:'#103238',border:'#bed8dc'},
 {id:'dark',name:'โหมดมืดพรีเมียม (Midnight)',bg:'#111820',heroBg:'#1a2430',heroEnd:'#141c26',surface:'#1e2936',primary:'#d4a853',primaryInk:'#111820',ink:'#f1f5f9',border:'#334155'}
];
function loadGoogleFont(fontName){
 if(!fontName)return;
 const href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(fontName).replace(/%20/g,'+')+':wght@400;500;600;700&display=swap';
 let link=$('storeFont')||$('dynamicThemeFont');
 if(!link){link=el('link');link.id='dynamicThemeFont';link.rel='stylesheet';document.head.append(link)}
 if(link.href!==href){link.media='all';link.href=href}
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
function applyTheme(t){
 const theme={...themePresets[0],...(t||{})};
 loadGoogleFont(theme.font);
 const root=document.documentElement.style;
 root.setProperty('--font-sans','"'+theme.font+'",system-ui,-apple-system,sans-serif');
 root.setProperty('--bg',theme.bg);
 root.setProperty('--hero-bg',theme.heroBg);
 root.setProperty('--hero-end',theme.heroEnd);
 root.setProperty('--surface',theme.surface);
 root.setProperty('--primary',theme.primary);
 root.setProperty('--primary-ink',theme.primaryInk||'#ffffff');
 root.setProperty('--ink',theme.ink);
 root.setProperty('--border',theme.border);
 for(const [key,prefix] of [['menuIntensity','menu'],['submenuIntensity','submenu']]){const c=menuTabColors(theme,key);root.setProperty('--'+prefix+'-bg',c.bg);root.setProperty('--'+prefix+'-ink',c.ink)}
}
async function refresh(){const r=await fetch('/api/catalog');if(!r.ok)throw Error('โหลดแคตตาล็อกไม่สำเร็จ');data=await r.json();if(!data.categories.includes(filter))filter='';syncFavicon(data.hero.favicon);if(workspace){renderBrandNode($('adminBrand'),brandName())}else{render();renderHero();renderSections();trackVisit()}}
function render(){
 applyTheme(data.theme);
 const brand=brandName(),brandEl=document.querySelector('header .brand');if(brandEl)renderBrandNode(brandEl,brand);
 syncFavicon(data.hero.favicon);
 document.title=(data.seo?.enabled&&data.seo.title)||brand||data.hero.title||'หน้าร้าน';
 document.documentElement.style.setProperty('--mobile-cols',String(data.mobile?.columns===1?1:2));
 document.documentElement.style.setProperty('--mobile-nav-size',(data.mobile?.navFontSize??100)+'%');
 document.documentElement.style.setProperty('--mobile-brand-scale',String((data.mobile?.brandFontSize??100)/100));
 document.body.dataset.mobileNav=data.mobile?.navInlineBrand?'inline':(data.mobile?.navSingleLine?'single':'wrap');
 for(const [id,text] of [['footerName',data.footer.name],['footerDescription',data.footer.description]]){
  const node=$(id);node.textContent=text;node.hidden=!text
 }
 const copy=document.querySelector('.hero .copy');
 const first=data.sections.find(s=>!s.parentId);
 for(const [tag,key] of [['small','eyebrow'],['h1','title'],['p','description'],['a','button']]){
  const node=copy.querySelector(tag);const text=el('span',data.hero[key]);
  const desktop=data.hero.sizes?.[key]??100,mob=data.mobile?.sizes?.[key]??desktop;
  text.style.setProperty('--fs-desktop',desktop+'%');text.style.setProperty('--fs-mobile',mob+'%');
  applyTextDecoration(text,data.hero.decorations?.[key]?.italic,data.hero.decorations?.[key]?.underline);
  const w=data.hero.weights?.[key];if(w==='bold'||w==='normal')text.style.setProperty('--fw',w==='bold'?'700':'400');
  node.replaceChildren(text);node.hidden=!data.hero[key]||(tag==='a'&&!first);
  if(tag==='a'&&first)node.href='#'+(first.anchor||'gallery-'+first.id)
 }
}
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
function parseClientMapUrl(raw){
 const text=typeof raw==='string'?raw.trim():'';if(!text)return '';
 const m=text.match(/<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
 const c=(m?(m[1]||m[2]):text).replace(/&amp;/g,'&').trim();
 if(/^https?:\/\//i.test(c)){
  try{
   const u=new URL(c);
   if(u.protocol!=='https:'||!/^(?:www\.|maps\.)?google\.(?:com|co\.th)$/.test(u.hostname.toLowerCase()))return '';
   if(u.pathname.startsWith('/maps/embed')||(u.pathname.startsWith('/maps')&&u.searchParams.get('output')==='embed'))return u.toString();
   const q=u.searchParams.get('q')||u.searchParams.get('query');
   const coords=u.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
   const place=u.pathname.match(/\/maps\/place\/([^/]+)/);
   const target=q||(coords?coords[1]+','+coords[2]:(place?decodeURIComponent(place[1].replace(/\+/g,' ')):null));
   return target?'https://maps.google.com/maps?q='+encodeURIComponent(target)+'&z=16&output=embed':''
  }catch{return ''}
 }
 return /[<>]/.test(c)?'':'https://maps.google.com/maps?q='+encodeURIComponent(c)+'&z=16&output=embed'
}
function renderTextLineCard(extras){
 if(!extras)return null;
 const hasLine=!!(extras.textQr||extras.lineId||extras.lineUrl);
 if(!hasLine)return null;
 const card=el('div');card.className='text-line-card';
 card.append(el('h3',extras.textQrLabel||'LINE Official'));
 if(extras.textQr){const qr=el('img');qr.src=extras.textQr;qr.alt=extras.textQrLabel||'LINE Official QR Code';qr.loading='lazy';card.append(qr)}
 if(extras.lineId){const id=el('div',extras.lineId);id.className='line-id';card.append(id)}
 const href=extras.lineUrl||(extras.lineId?'https://line.me/R/ti/p/'+encodeURIComponent(extras.lineId):'');
 if(href){const a=el('a','เพิ่มเพื่อนทาง LINE');a.className='line-add-btn';a.href=href;a.target='_blank';a.rel='noopener noreferrer';card.append(a)}
 return card
}
function renderSectionExtras(extras){
 if(!extras)return null;
 const mapUrl=parseClientMapUrl(extras.mapUrl);
 const hasPhoto=!!extras.lineQr;
 if(!mapUrl&&!hasPhoto)return null;
 const box=el('div');box.className='section-extras';
 box.dataset.layout=extras.layout||'side';
 box.dataset.count=String((mapUrl?1:0)+(hasPhoto?1:0));
 if(mapUrl){
  const card=el('div');card.className='extras-card extras-map';
  card.append(el('h3',extras.mapTitle||'แผนที่ร้าน'));
  const frame=el('iframe');frame.src=mapUrl;frame.loading='lazy';frame.referrerPolicy='no-referrer-when-downgrade';frame.allowFullscreen=true;frame.title=extras.mapTitle||'แผนที่ Google Maps';
  card.append(frame);
  const open=el('a','เปิดใน Google Maps');open.className='map-open';open.target='_blank';open.rel='noopener noreferrer';
  try{const u=new URL(mapUrl);const q=u.searchParams.get('q');open.href=q?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q):mapUrl}catch{open.href=mapUrl}
  card.append(open);box.append(card)
 }
 if(hasPhoto){
  const card=el('div');card.className='extras-card extras-photo';
  if(extras.lineLabel)card.append(el('h3',extras.lineLabel));
  const img=el('img');img.src=extras.lineQr;img.alt=extras.lineLabel||'รูปภาพประกอบ';img.loading='lazy';
  if(!workspace){const zoom=btn('',()=>showGalleryImage(extras.lineQr,extras.lineLabel||'รูปภาพประกอบ','',img));zoom.className='photo-zoom';zoom.append(img);card.append(zoom)}
  else card.append(img);
  box.append(card)
 }
 return box
}
function renderSections(){
 for(const dispose of sectionGalleries.splice(0))dispose();
 const links=$('menuLinks'),sections=$('sections');sections.replaceChildren();
 links.replaceChildren();
 const events=new AbortController(),options={signal:events.signal},targets=new Map();
 sectionGalleries.push(()=>events.abort());
 let opened=null;
 function closeMenu(){
  if(!opened)return;
  opened.list.hidden=true;opened.toggle.setAttribute('aria-expanded','false');opened=null
 }
 function navLink(id,name,children){
  const group=el('div'),parent=el('a',name);group.className='top-menu';parent.href='#'+id;group.append(parent);links.append(group);
  parent.addEventListener('click',closeMenu);
  if(!children.length)return;
  const list=el('div'),toggle=btn('',()=>{if(opened?.group===group)closeMenu();else openMenu()});
  toggle.className='top-menu-toggle';toggle.setAttribute('aria-label','เมนูย่อย '+name);toggle.setAttribute('aria-expanded','false');
  list.id='subnav-'+id;toggle.setAttribute('aria-controls',list.id);list.className='top-submenu';list.hidden=true;group.append(toggle,list);
  function openMenu(){closeMenu();list.hidden=false;toggle.setAttribute('aria-expanded','true');opened={group,list,toggle}}
  group.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')openMenu()});
  group.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&opened?.group===group&&!group.contains(document.activeElement))closeMenu()});
  group.addEventListener('focusout',e=>{if(opened?.group===group&&!group.contains(e.relatedTarget))closeMenu()});
  for(const child of children){
   const a=el('a',child.name),key='gallery-'+child.id;a.href='#'+key;list.append(a);
   a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();if(location.hash!==a.hash)history.pushState(null,'',a.hash);
    closeMenu();trackCategory(child.id);targets.get(key)?.(true)
   }
  }
 }
 document.addEventListener('pointerdown',e=>{if(opened&&!opened.group.contains(e.target))closeMenu()},options);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){const toggle=opened.toggle;closeMenu();toggle.focus()}},options);
 const followHash=()=>targets.get(location.hash.slice(1))?.(false);
 window.addEventListener('hashchange',followHash,options);

 for(const entry of data.sections.filter(s=>!s.parentId)){
  const section=el('section');section.id=entry.anchor||'gallery-'+entry.id;section.className='wrap catalog portfolio';
  sections.append(section);
  const heading=el('h2',entry.name);
  if(entry.titleSize&&entry.titleSize!==100)heading.style.setProperty('--sec-title-scale',String(entry.titleSize/100));
  section.append(heading);
  const children=data.sections.filter(s=>s.parentId===entry.id);
  navLink(section.id,entry.name,children);
  function renderContent(item,container){
    const extrasNode=renderSectionExtras(item.extras);
    if(extrasNode&&item.extras?.position==='top')container.append(extrasNode);
    let dispose=()=>{};
    const showText=item.layout==='text'||item.layout==='both';
    const textLine=renderTextLineCard(item.extras);
    if(showText&&textLine){
     const wrap=el('div');wrap.className='section-text-with-qr';
     const copy=el('p',item.text);copy.className='request-detail';applyTextDecoration(copy,item.textItalic,item.textUnderline);if(item.textWeight==='bold')copy.dataset.weight='bold';if(item.textSize&&item.textSize!==100)copy.style.fontSize=item.textSize+'%';
     wrap.append(copy,textLine);container.append(wrap)
    }else if(showText){
     const copy=el('p',item.text);copy.className='request-detail';applyTextDecoration(copy,item.textItalic,item.textUnderline);if(item.textWeight==='bold')copy.dataset.weight='bold';if(item.textSize&&item.textSize!==100)copy.style.fontSize=item.textSize+'%';container.append(copy)
    }else if(textLine){
     const wrap=el('div');wrap.className='section-text-with-qr qr-only';wrap.append(textLine);container.append(wrap)
    }
    if(item.layout==='motion'){
     const gallery=el('figure');gallery.className='arc-gallery collection-slider';gallery.tabIndex=0;container.append(gallery);
     dispose=mountGallery(gallery,item.images.map(i=>({image:i.src,name:i.caption||item.name,detail:i.detail})),item.name)
    }else if(item.layout!=='text'){
     const pageSize=12;
     const grid=el('div');grid.className='grid';container.append(grid);
     let shown=0;
     const moreWrap=el('div');moreWrap.className='gallery-more';
     const moreBtn=btn('แสดงเพิ่มเติม',appendBatch);
     moreWrap.append(moreBtn);
     function appendBatch(){
     const next=item.images.slice(shown,shown+pageSize);
     for(const [offset,image] of next.entries()){const figure=el('figure');const label=image.caption||item.name;const bName=brandName();const alt=image.caption?(image.caption+' — '+item.name+(bName?' | '+bName:'')):(item.name+' ตัวอย่างที่ '+(shown+offset+1)+(bName?' | '+bName:''));const zoom=btn('',()=>showGalleryImage(image.src,label,image.detail,zoom.querySelector('img')));zoom.className='photo-zoom';zoom.append(photo(image.src,alt));figure.append(zoom);if(image.caption)figure.append(el('figcaption',image.caption));grid.append(figure)}
     shown+=next.length;
     if(shown>=item.images.length)moreWrap.remove();
     }
     appendBatch();
     if(shown<item.images.length)container.append(moreWrap);
    }
    if(extrasNode&&item.extras?.position!=='top')container.append(extrasNode);
   return dispose
  }
  sectionGalleries.push(renderContent(entry,section));
  if(children.length){
   const filters=el('div'),content=el('div'),buttons=new Map();
   filters.className='filters';section.append(filters,content);
   let selectedId,dispose=()=>{};
   function show(item){
    if(selectedId===item.id)return;selectedId=item.id;
    dispose();content.replaceChildren();
    for(const [id,button] of buttons)button.setAttribute('aria-pressed',String(id===item.id));
    dispose=renderContent(item,content)
   }
   for(const child of children){
    const key='gallery-'+child.id,button=btn(child.name,()=>{
     if(location.hash!=='#'+key)history.pushState(null,'','#'+key);
     trackCategory(child.id);show(child)
    });
    if(child.titleSize&&child.titleSize!==100)button.style.fontSize=child.titleSize+'%';
    button.id=key;buttons.set(child.id,button);filters.append(button);
    targets.set(key,focus=>{show(child);if(focus)button.focus({preventScroll:true});filters.scrollIntoView({block:'start'})})
   }
   show(children.find(child=>location.hash==='#gallery-'+child.id)||children[0]);sectionGalleries.push(()=>dispose())
  }
  if(section.id==='contact')section.append(btn('ขอใบเสนอราคา',()=>quote()))
 }
 followHash()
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
let selectedMenuId='';
function detailField(container,value=''){
 const label=el('label','คำอธิบายเมื่อเปิดรูป (ถ้ามี)'),input=el('textarea');
 input.rows=2;input.maxLength=1200;input.placeholder='เช่น ผ้าออกซ์ฟอร์ด คอตตอน 100%';input.value=value;label.append(input);container.append(label);return input
}
function renderMenuPreview(preview,entry){
 preview.replaceChildren(el('h3',entry.name));
 for(const item of [entry]){
  if(item.parentId&&item!==entry)preview.append(el('h4',item.name));
  if(item.text){const detail=el('p',item.text);detail.className='request-detail';preview.append(detail)}
  if(item.locked){
   preview.append(el('p','🔒 '+item.name+' ปิดการแก้ไขอยู่ — เปิดการแก้ไขจากเมนูนี้ก่อนเพิ่ม แก้ไข หรือลบรูป'));
   const grid=el('div');grid.className='menu-preview-grid';
   for(const image of item.images){const card=el('figure');card.append(photo(image.src,image.caption||item.name));if(image.detail)card.append(el('figcaption',image.detail));grid.append(card)}
   preview.append(grid);continue;
  }
  if(!item.images.length){
   preview.append(el('p','ยังไม่มีรูปในหัวข้อนี้'));continue
  }
  const savedSrcs=item.images.map(i=>i.src);
  let draft=[...item.images];
  const selectedSrcs=new Set();
  let query='',compact=item.images.length>12,pageSize=24,page=0;
  const isDirty=()=>draft.some((img,idx)=>img.src!==savedSrcs[idx]);

  const toolbar=el('div');toolbar.className='photo-toolbar';
  const leftGroup=el('div');leftGroup.className='photo-toolbar-group';
  const rightGroup=el('div');rightGroup.className='photo-toolbar-group';

  const countLabel=el('strong','ทั้งหมด '+item.images.length+' รูป');
  const searchInput=el('input');searchInput.type='search';searchInput.className='photo-search';searchInput.placeholder='ค้นหาคำบรรยาย หรือ #ลำดับ…';
  searchInput.oninput=()=>{query=searchInput.value.trim().toLowerCase();page=0;drawGrid()};

  const compactBtn=btn('มุมมองกะทัดรัด',()=>{compact=true;drawGrid()});
  const detailBtn=btn('มุมมองละเอียด',()=>{compact=false;drawGrid()});
  const perPageSel=el('select');perPageSel.setAttribute('aria-label','จำนวนรูปต่อหน้า');
  for(const [val,txt] of [['24','24 รูป/หน้า'],['48','48 รูป/หน้า'],['9999','แสดงทั้งหมด']]){
   const opt=el('option',txt);opt.value=val;perPageSel.append(opt)
  }
  perPageSel.value=String(pageSize);
  perPageSel.onchange=()=>{pageSize=Number(perPageSel.value)||24;page=0;drawGrid()};
  leftGroup.append(countLabel,searchInput,compactBtn,detailBtn,perPageSel);

  const selectPageBtn=btn('เลือกหน้านี้',()=>{
   const visible=getPageItems();
   const allSelected=visible.length&&visible.every(v=>selectedSrcs.has(v.image.src));
   for(const v of visible){if(allSelected)selectedSrcs.delete(v.image.src);else selectedSrcs.add(v.image.src)}
   drawGrid()
  });
  const bulkDelBtn=btn('ลบที่เลือก',async()=>{
   const targets=[...selectedSrcs];if(!targets.length)return;
   if(!window.confirm('ย้ายรูปที่เลือก '+targets.length+' รูปใน “'+item.name+'” ไปถังขยะ? กู้คืนได้ภายใน 30 วัน'))return;
   bulkDelBtn.disabled=true;
   try{
    for(const [i,src] of targets.entries()){
     $('msg').textContent='กำลังลบรูป '+(i+1)+' / '+targets.length+'…';
     await postChange('remove',{target:'section-photo',id:item.id,image:src})
    }
    await refresh();admin(workspace?'menu-'+entry.id:'menus');$('msg').textContent='ย้ายรูปที่เลือก '+targets.length+' รูปไปถังขยะแล้ว'
   }catch(error){$('msg').textContent=error.message;bulkDelBtn.disabled=false}
  });
  bulkDelBtn.className='danger-btn';
  const saveOrder=btn('บันทึกลำดับรูป',async()=>{
   saveOrder.disabled=resetOrder.disabled=true;
   try{await mutate('section-photo-order',{id:item.id,images:draft.map(i=>i.src)},workspace?'menu-'+entry.id:'menus')}
   catch(error){$('msg').textContent=error.message;updateControls()}
  });
  saveOrder.className='order-save';
  const resetOrder=btn('ยกเลิกลำดับ',()=>{draft=[...item.images];drawGrid()});
  const clear=btn('ลบทั้งหมด',async()=>{
   const message='ย้ายรูปทั้ง '+item.images.length+' รูปใน “'+item.name+'” ไปถังขยะ? กู้คืนได้ภายใน 30 วัน';
   if(!window.confirm(message))return;
   clear.disabled=true;
   try{await mutate('remove',{target:'section-photos',id:item.id,images:item.images.map(i=>i.src)},workspace?'menu-'+entry.id:'menus')}
   catch(error){$('msg').textContent=error.message;clear.disabled=false}
  });
  clear.className='danger-btn';
  rightGroup.append(selectPageBtn,bulkDelBtn,saveOrder,resetOrder,clear);
  toolbar.append(leftGroup,rightGroup);
  preview.append(toolbar);

  const pagerTop=el('div');pagerTop.className='photo-pager';
  const grid=el('div');grid.className='menu-preview-grid';
  const pagerBot=el('div');pagerBot.className='photo-pager';
  preview.append(pagerTop,grid,pagerBot);

  let dragFrom=-1;
  function getFiltered(){
   return draft.map((image,index)=>({image,index})).filter(({image,index})=>{
    if(!query)return true;
    const numMatch=query.replace(/^#/,'');
    if(/^\d+$/.test(numMatch)&&String(index+1)===numMatch)return true;
    return (image.caption||'').toLowerCase().includes(query)||(image.detail||'').toLowerCase().includes(query)
   })
  }
  function getPageItems(){
   const all=getFiltered();
   const totalPages=Math.max(1,Math.ceil(all.length/pageSize));
   if(page>=totalPages)page=totalPages-1;
   return all.slice(page*pageSize,(page+1)*pageSize)
  }
  function movePhoto(from,to){
   const target=Math.max(0,Math.min(draft.length-1,to));
   if(from===target||from<0||from>=draft.length)return;
   const [moved]=draft.splice(from,1);
   draft.splice(target,0,moved);
   drawGrid();
  }
  function updateControls(){
   const dirty=isDirty();
   saveOrder.disabled=!dirty;resetOrder.hidden=!dirty;
   compactBtn.setAttribute('aria-pressed',String(compact));
   detailBtn.setAttribute('aria-pressed',String(!compact));
   bulkDelBtn.hidden=selectedSrcs.size===0;
   bulkDelBtn.textContent='ลบที่เลือก ('+selectedSrcs.size+' รูป)';
  }
  function renderPager(node,total,totalPages){
   node.replaceChildren();
   node.hidden=totalPages<=1;
   if(totalPages<=1)return;
   const start=page*pageSize+1,end=Math.min(total,(page+1)*pageSize);
   const prevBtn=btn('◀ หน้าก่อน',()=>{if(page>0){page--;drawGrid();toolbar.scrollIntoView({block:'nearest'})}});prevBtn.disabled=page===0;
   const info=el('span','หน้า '+(page+1)+' / '+totalPages+' (รูปที่ '+start+'–'+end+' จาก '+total+' รูป)');
   const nextBtn=btn('หน้าถัดไป ▶',()=>{if(page<totalPages-1){page++;drawGrid();toolbar.scrollIntoView({block:'nearest'})}});nextBtn.disabled=page>=totalPages-1;
   node.append(prevBtn,info,nextBtn)
  }
  function drawGrid(){
   const all=getFiltered();
   const totalPages=Math.max(1,Math.ceil(all.length/pageSize));
   if(page>=totalPages)page=totalPages-1;
   const visible=all.slice(page*pageSize,(page+1)*pageSize);
   const allPageSelected=visible.length>0&&visible.every(v=>selectedSrcs.has(v.image.src));
   selectPageBtn.textContent=allPageSelected?'ยกเลิกเลือกหน้านี้':'เลือกหน้านี้';
   grid.classList.toggle('compact',compact);
   updateControls();
   renderPager(pagerTop,all.length,totalPages);
   renderPager(pagerBot,all.length,totalPages);
   grid.replaceChildren();
   if(!visible.length){grid.append(el('p','ไม่พบรูปที่ตรงกับคำค้นหา'));return}
   visible.forEach(({image,index})=>{
    const card=el('figure');card.draggable=!query;
    const isSel=selectedSrcs.has(image.src);
    if(isSel)card.classList.add('selected-card');
    if(!query){
     card.addEventListener('dragstart',e=>{dragFrom=index;card.classList.add('dragging');if(e.dataTransfer){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(index))}});
     card.addEventListener('dragend',()=>{dragFrom=-1;card.classList.remove('dragging');for(const c of grid.children)c.classList.remove('drag-over')});
     card.addEventListener('dragover',e=>{if(dragFrom<0||dragFrom===index)return;e.preventDefault();card.classList.add('drag-over')});
     card.addEventListener('dragleave',()=>card.classList.remove('drag-over'));
     card.addEventListener('drop',e=>{e.preventDefault();card.classList.remove('drag-over');if(dragFrom>=0&&dragFrom!==index)movePhoto(dragFrom,index)});
    }

    const orderBar=el('div');orderBar.className='photo-order-bar';
    const chk=el('input');chk.type='checkbox';chk.className='photo-select-chk';chk.checked=isSel;chk.setAttribute('aria-label','เลือกรูปที่ '+(index+1));
    chk.onchange=()=>{if(chk.checked)selectedSrcs.add(image.src);else selectedSrcs.delete(image.src);card.classList.toggle('selected-card',chk.checked);updateControls()};
    const badge=el('span','#'+(index+1));badge.className='photo-order-badge';badge.title='ลากเพื่อย้ายตำแหน่ง (แถว '+(Math.floor(index/3)+1)+')';
    const leftBar=el('div');leftBar.style.cssText='display:flex;align-items:center;gap:6px';leftBar.append(chk,badge);
    const orderBtns=el('div');orderBtns.className='photo-order-btns';
    const toTop=btn('ต้นสุด',()=>movePhoto(index,0));toTop.title='ย้ายไปลำดับที่ 1';toTop.disabled=index===0;
    const prev=btn('◀',()=>movePhoto(index,index-1));prev.setAttribute('aria-label','เลื่อนไปก่อนหน้า');prev.disabled=index===0;
    const next=btn('▶',()=>movePhoto(index,index+1));next.setAttribute('aria-label','เลื่อนไปถัดไป');next.disabled=index===draft.length-1;
    const posInput=el('input');posInput.type='number';posInput.min=1;posInput.max=draft.length;posInput.value=index+1;posInput.setAttribute('aria-label','ย้ายไปลำดับที่');posInput.title='พิมพ์ลำดับที่ต้องการแล้วกด Enter';
    const applyPos=()=>{const val=parseInt(posInput.value,10);if(Number.isInteger(val)&&val>=1&&val<=draft.length&&val-1!==index)movePhoto(index,val-1);else posInput.value=index+1};
    posInput.onchange=applyPos;
    posInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyPos()}};
    orderBtns.append(toTop,prev,next,posInput);
    orderBar.append(leftBar,orderBtns);
    card.append(orderBar);

    const img=photo(image.src,image.caption||item.name);
    img.loading='lazy';img.draggable=false;card.append(img);
    if(image.caption)card.append(el('figcaption',image.caption));
    const detailWrap=el('div');detailWrap.className='photo-detail-wrap';
    const detail=detailField(detailWrap,image.detail);
    card.append(detailWrap);
    const controls=el('div');controls.className='photo-actions';
    const toggleDetailBtn=btn('แก้ไข',()=>{card.classList.toggle('editing-detail');toggleDetailBtn.textContent=card.classList.contains('editing-detail')?'ซ่อน':'แก้ไข'});
    toggleDetailBtn.hidden=!compact;
    const saveDetail=btn('บันทึก',async()=>{
     saveDetail.disabled=true;
     try{const value=detail.value.trim();await postChange('photo-detail',{id:item.id,image:image.src,detail:value});image.detail=value;saveDetail.disabled=detail.value.trim()===value;$('msg').textContent='บันทึกคำอธิบายแล้ว'}
     catch(error){$('msg').textContent=error.message;saveDetail.disabled=false}
    });
    const remove=btn('ลบ',()=>{
     const confirmBtn=btn('ยืนยันลบ',async()=>{
      confirmBtn.disabled=true;
      try{await mutate('remove',{target:'section-photo',id:item.id,image:image.src},workspace?'menu-'+entry.id:'menus')}
      catch(error){$('msg').textContent=error.message;confirmBtn.disabled=false}
     });
     controls.replaceChildren(el('p','ย้ายรูปนี้ไปถังขยะ?'),confirmBtn,btn('ยกเลิก',()=>controls.replaceChildren(toggleDetailBtn,saveDetail,remove)))
    });
    remove.className='delete-photo';saveDetail.disabled=true;
    detail.oninput=()=>{saveDetail.disabled=detail.value.trim()===(image.detail||'')};
    controls.append(toggleDetailBtn,saveDetail,remove);card.append(controls);grid.append(card)
   });
  }
  drawGrid();
 }
}
function sizeField(form,label,value=100){
 const input=field(form,label+' (%)','number');input.min=40;input.max=300;input.step=1;input.value=value;return input
}
function seoPanel(){
 const saved={enabled:false,title:'',description:'',siteName:'',siteUrl:'',shareImage:'',shareImageAlt:'',verification:'',allowIndexing:true,phone:'',address:'',openingHours:'',sameAs:'',faq:[],showTrust:true,showGuide:true,trust:[],process:[],...data.seo};
 const defaultTrust=[
  {title:'งานตัดเย็บประณีต',desc:'ทรงสวย ใส่สบาย ทนทานทุกการใช้งาน'},
  {title:'ผ้าให้เลือกกว่า 300 ลาย',desc:'ผ้าสีพื้น ลายริ้ว ลายสก๊อต เกรดพรีเมี่ยม'},
  {title:'รองรับงานองค์กรครบวงจร',desc:'รับปัก-พิมพ์ลายโลโก้ พร้อมใบเสนอราคา'},
  {title:'จัดส่งทั่วประเทศ',desc:'ให้คำปรึกษาเรื่องผ้าและไซส์ก่อนผลิต'}
 ];
 const defaultProcess=[
  {title:'เลือกแบบเสื้อและเนื้อผ้า',desc:'เลือกจากคลังผลงาน ผ้าสีพื้น ผ้าลายริ้ว ผ้าลายสก๊อต หรือผ้าเกรดพรีเมี่ยม'},
  {title:'ส่งโลโก้และจำนวนไซส์',desc:'แจ้งจำนวนเสื้อ ตารางไซส์ และตำแหน่งปักหรือพิมพ์ลายที่ต้องการ'},
  {title:'ยืนยันใบเสนอราคา',desc:'รับใบเสนอราคาที่ชัดเจนและสรุปรายละเอียดก่อนเริ่มงานผลิต'},
  {title:'ผลิตและจัดส่งทั่วประเทศ',desc:'ตัดเย็บประณีต ตรวจสอบคุณภาพทุกตัว พร้อมจัดส่งตรงเวลา'}
 ];
 const defaultFaqs=[
  {q:'รับตัดเสื้อเชิ้ตยูนิฟอร์มขั้นต่ำกี่ตัว?',a:'สามารถสอบถามจำนวนและรายละเอียดการสั่งผลิตได้ทันที ทีมงานพร้อมให้คำแนะนำตามงบประมาณและจำนวนพนักงานขององค์กร'},
  {q:'มีเนื้อผ้าตัดเสื้อเชิ้ตอะไรให้เลือกบ้าง?',a:'มีผ้าให้เลือกหลากหลาย ทั้งผ้าสีพื้น ผ้าลายริ้ว ผ้าลายสก๊อต และผ้าเกรดพรีเมี่ยม สวมใส่สบาย ระบายอากาศดี รีดง่าย เหมาะสำหรับงานออฟฟิศและองค์กร'},
  {q:'สามารถปักหรือสกรีนโลโก้องค์กรลงบนเสื้อได้ไหม?',a:'รองรับทั้งงานปักโลโก้และงานเสื้อเชิ้ตพิมพ์ลายตามแบบของบริษัท เพียงส่งไฟล์โลโก้หรือตัวอย่างแบบให้ทีมงานช่วยประเมินราคา'},
  {q:'ขั้นตอนและระยะเวลาในการสั่งผลิตใช้เวลากี่วัน?',a:'หลังจากเลือกแบบผ้า ส่งโลโก้ และยืนยันใบเสนอราคาพร้อมขนาดไซส์แล้ว ทีมงานจะแจ้งกำหนดส่งมอบที่ชัดเจนและจัดส่งให้ทั่วประเทศ'},
  {q:'ต้องการขอใบเสนอราคาหรือออกเอกสารสำหรับองค์กรทำอย่างไร?',a:'สามารถกดปุ่มขอใบเสนอราคาบนหน้าเว็บ หรือแอด LINE Official เพื่อแจ้งจำนวน แบบผ้า และรายละเอียดองค์กรได้ตลอดเวลา'}
 ];
 const form=el('form');form.className='panel seo-editor';panel.append(form);
 const scoreCard=el('div');scoreCard.className='seo-score-card';
 const scoreHead=el('div');scoreHead.className='seo-score-head';
 const scoreVal=el('strong','0/100');const scoreTitle=el('div');scoreTitle.append(el('h3','คะแนนความพร้อม SEO (ฟรี 100%)'),el('p','ระบบตรวจเช็กและสร้าง Schema อัตโนมัติ (ClothingStore + WebSite + FAQPage + OfferCatalog)'));
 const autoFillBtn=btn('เติมค่าแนะนำ SEO อัตโนมัติ',()=>{
  const b=brandName()||'SHIRT DEE DEE';
  controls.enabled.checked=true;controls.allowIndexing.checked=true;
  if(!controls.title.value.trim())controls.title.value=b+' | รับตัดเสื้อเชิ้ตยูนิฟอร์ม เสื้อเชิ้ตพนักงานองค์กร';
  if(!controls.description.value.trim())controls.description.value='รับตัดเสื้อเชิ้ตยูนิฟอร์ม เสื้อเชิ้ตทำงาน เสื้อเชิ้ตพิมพ์ลาย ปักโลโก้องค์กร เลือกผ้าได้กว่า 300 ลาย (ผ้าสีพื้น ลายริ้ว ลายสก๊อต เกรดพรีเมี่ยม) ขอใบเสนอราคาได้ทันที';
  if(!controls.siteName.value.trim())controls.siteName.value=b;
  if(!controls.siteUrl.value.trim()&&location.protocol==='https:')controls.siteUrl.value=location.origin;
  if(!controls.shareImage.value.trim()){const first=(data.slides?.[0]?.image)||(data.sections?.flatMap(s=>s.images||[])[0]?.src)||'';if(first)controls.shareImage.value=first}
  if(!controls.shareImageAlt.value.trim())controls.shareImageAlt.value='ตัวอย่างผลงานเสื้อเชิ้ตยูนิฟอร์มและผ้าตัดเสื้อ '+b;
  update();$('msg').textContent='เติมค่าแนะนำให้แล้ว กรุณาตรวจสอบและกด “บันทึกการตั้งค่า SEO” ด้านล่างสุด';
 });
 autoFillBtn.className='seo-autofill-btn';
 scoreHead.append(scoreVal,scoreTitle,autoFillBtn);
 const scoreChecks=el('div');scoreChecks.className='seo-checks';
 scoreCard.append(scoreHead,scoreChecks);form.append(scoreCard);
 const controls={};
 function section(title,help){const box=el('section');box.className='seo-section';box.append(el('h3',title),el('p',help));form.append(box);return box}
 function toggle(box,key,title,help){
  const label=el('label');label.className='seo-toggle';const input=el('input');input.type='checkbox';input.checked=saved[key];controls[key]=input;
  label.append(input,el('span',title));box.append(label,el('p',help));return input;
 }
 function input(box,key,title,help,max,placeholder,multiline=false){
  const label=el('label',title),control=el(multiline?'textarea':'input');control.id='seo-'+key;control.maxLength=max;control.value=saved[key]||'';control.placeholder=placeholder||'';control.required=false;if(multiline)control.rows=3;else control.type='text';
  const note=el('p',help);note.id='seo-help-'+key;note.className='seo-help';control.setAttribute('aria-describedby',note.id);label.append(control);box.append(label,note);controls[key]=control;return control;
 }
 const status=section('1. สถานะการใช้งาน','เปิดสวิตช์นี้เพื่อให้ Google และแอปแชร์ลิงก์เห็น Title, Description, Canonical และ Schema ที่ตั้งค่าไว้');
 toggle(status,'enabled','เปิดใช้ข้อมูล SEO บนหน้าร้าน','เมื่อเปิดและบันทึก ระบบจะแสดงข้อมูล SEO และ JSON-LD Schema ใน HTML ของหน้าแรกทันที');
 const search=section('2. ข้อมูลสำหรับผลค้นหา (Title & Description)','ใส่คีย์เวิร์ดหลักที่ลูกค้าค้นหาจริง เช่น รับตัดเสื้อเชิ้ตยูนิฟอร์ม เสื้อเชิ้ตพนักงาน ปักโลโก้องค์กร');
 input(search,'title','ชื่อหน้า (SEO Title)','แนะนำความยาว 35–65 ตัวอักษร ใส่ชื่อบริการหลัก + ชื่อแบรนด์',120,'SHIRT DEE DEE | รับตัดเสื้อเชิ้ตยูนิฟอร์ม เสื้อเชิ้ตพนักงานองค์กร');
 input(search,'description','คำอธิบายหน้า (Meta Description)','แนะนำความยาว 100–160 ตัวอักษร สรุปจุดเด่นและชวนลูกค้ากดเข้ามาขอใบเสนอราคา',320,'รับตัดเสื้อเชิ้ตยูนิฟอร์ม เสื้อเชิ้ตทำงาน เสื้อเชิ้ตพิมพ์ลาย ปักโลโก้องค์กร เลือกผ้าได้กว่า 300 ลาย',true);
 const count=el('p');count.className='seo-help';search.append(count);
 const domain=section('3. ชื่อเว็บไซต์และโดเมนหลัก','ใช้ระบุโดเมนหลัก (Canonical) และสร้าง sitemap.xml อัตโนมัติ');
 input(domain,'siteName','ชื่อเว็บไซต์เมื่อแชร์','ชื่อแบรนด์สั้น ๆ สำหรับแสดงบน Google และ LINE/Facebook',100,'SHIRT DEE DEE');
 input(domain,'siteUrl','โดเมนหลัก (Canonical URL)','เช่น https://www.shirtdd.com ไม่ต้องใส่ / ต่อท้าย',300,'https://www.shirtdd.com');
 const share=section('4. รูปเวลาแชร์ลิงก์ (LINE / Facebook)','แนะนำภาพแนวนอนที่คมชัด เลือกจากคลังรูปของร้านได้ทันที');
 input(share,'shareImage','URL รูปสำหรับแชร์','เลือกจากคลังด้านล่างหรือใส่ URL HTTPS ที่เปิดดูได้สาธารณะ',1500,'https://www.shirtdd.com/media/...');
 const pickLabel=el('label','เลือกรูปจากคลังร้าน'),pick=el('select');pick.append(el('option','เลือกรูปเพื่อใส่ URL ด้านบน'));pick.options[0].value='';
 const seen=new Set();for(const item of [...(data.slides||[]).map(s=>({src:s.image,label:s.name})),...(data.sections||[]).flatMap(s=>(s.images||[]).map((im,i)=>({src:im.src,label:s.name+' · '+(im.caption||'รูป '+(i+1))})))]){
  if(!item.src||seen.has(item.src))continue;seen.add(item.src);const o=el('option',item.label||item.src);o.value=item.src;pick.append(o);
 }
 pick.onchange=()=>{if(pick.value){controls.shareImage.value=pick.value;update()}};pickLabel.append(pick);share.append(pickLabel);
 input(share,'shareImageAlt','คำอธิบายรูปแชร์','อธิบายภาพด้วยภาษาธรรมชาติ เช่น เสื้อเชิ้ตยูนิฟอร์มผ้า Oxford ปักโลโก้',200,'ตัวอย่างผลงานเสื้อเชิ้ตยูนิฟอร์ม SHIRT DEE DEE');
 const discovery=section('5. การค้นพบเว็บไซต์ & Google Search Console','เปิดอนุญาตให้ Google จัดทำดัชนี และส่ง sitemap.xml ไปที่ Google Search Console ฟรี');
 toggle(discovery,'allowIndexing','อนุญาตให้เครื่องมือค้นหาจัดทำดัชนีหน้าแรก','ควรเปิดไว้เสมอเพื่อให้เว็บติด Google (หน้าหลังบ้าน /admin ถูกล็อกไม่ให้ Google เก็บอัตโนมัติอยู่แล้ว)');
 input(discovery,'verification','รหัสยืนยัน Google Search Console (ไม่บังคับ)','วางเฉพาะค่า content จากแท็ก HTML ของ Google Search Console',200,'รหัสจาก Google Search Console');
 const sitemapNote=el('p');discovery.append(sitemapNote);
 const resources=el('p');for(const [title,url] of [['เปิด robots.txt','/robots.txt'],['เปิด sitemap.xml','/sitemap.xml'],['Google Search Console','https://search.google.com/search-console']]){const a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';resources.append(a,document.createTextNode(' · '))}discovery.append(resources);
 const localSeo=section('6. ข้อมูลร้านสำหรับ Local SEO & Google Maps (ClothingStore Schema)','ช่วยให้ Google เชื่อมโยงเว็บไซต์กับร้านจริง เบอร์โทร ที่อยู่ และโซเชียลมีเดียของคุณ (ฟรี 100%)');
 input(localSeo,'phone','เบอร์โทรศัพท์ร้าน','เช่น 08x-xxx-xxxx (แสดงในข้อมูลโครงสร้างร้านสำหรับ Google)',40,'08x-xxx-xxxx');
 input(localSeo,'address','ที่อยู่ร้าน / เขต / จังหวัด','เช่น เขตจตุจักร กรุงเทพมหานคร 10900',240,'เขต/แขวง จังหวัด รหัสไปรษณีย์');
 input(localSeo,'openingHours','เวลาทำการ','เช่น Mo-Sa 08:30-17:30 หรือ จันทร์–เสาร์ 08:30–17:30',120,'Mo-Sa 08:30-17:30');
 input(localSeo,'sameAs','ลิงก์โซเชียลของร้าน (บรรทัดละ 1 ลิงก์ HTTPS)','เช่น ลิงก์ LINE OA, Facebook Page, Instagram หรือ TikTok เพื่อให้ Google ยืนยันตัวตนแบรนด์',800,'https://line.me/R/ti/p/@...\nhttps://www.facebook.com/...',true);
 const faqSec=section('7. คำถามที่พบบ่อย (FAQ) บนหน้าเว็บ & Google FAQ Schema','แก้ไขคำถาม-คำตอบได้เอง ระบบจะแสดงบนหน้าเว็บและส่งให้ Google FAQPage Schema ตรงกันอัตโนมัติ (ถ้าปล่อยว่างทั้งหมดจะใช้ชุดมาตรฐาน 5 ข้อ)');
 let faqDraft=(Array.isArray(saved.faq)&&saved.faq.length?saved.faq:defaultFaqs).map(x=>({q:x.q||'',a:x.a||''}));
 const faqListWrap=el('div');faqListWrap.className='seo-faq-editor';faqSec.append(faqListWrap);
 const faqActions=el('div');faqActions.className='seo-faq-actions';
 const addFaqBtn=btn('+ เพิ่มคำถาม',()=>{if(faqDraft.length>=15){$('msg').textContent='ใส่ได้สูงสุด 15 ข้อ';return}faqDraft.push({q:'',a:''});renderFaqEditor();update()});
 const resetFaqBtn=btn('คืนค่ามาตรฐาน 5 ข้อ',()=>{faqDraft=defaultFaqs.map(x=>({...x}));renderFaqEditor();update()});
 faqActions.append(addFaqBtn,resetFaqBtn);faqSec.append(faqActions);
 function renderFaqEditor(){
  faqListWrap.replaceChildren();
  faqDraft.forEach((item,idx)=>{
   const row=el('div');row.className='seo-faq-row';
   const head=el('div');head.className='seo-faq-row-head';
   head.append(el('strong','ข้อ '+(idx+1)),btn('ลบ',()=>{faqDraft.splice(idx,1);renderFaqEditor();update()}));
   const qIn=el('input');qIn.type='text';qIn.maxLength=200;qIn.placeholder='คำถามที่ลูกค้าถามบ่อย…';qIn.value=item.q;qIn.oninput=()=>{item.q=qIn.value;update()};
   const aIn=el('textarea');aIn.rows=2;aIn.maxLength=800;aIn.placeholder='คำตอบที่ชัดเจนและมีคีย์เวิร์ดธรรมชาติ…';aIn.value=item.a;aIn.oninput=()=>{item.a=aIn.value;update()};
   row.append(head,qIn,aIn);faqListWrap.append(row);
  });
 }
 renderFaqEditor();
 const blocksSec=section('8. จัดการแถบจุดเด่นบริการ & ขั้นตอนสั่งตัดบนหน้าเว็บ','เปิด-ปิดการแสดงผล และแก้ไขข้อความของแถบจุดเด่นใต้เฮดเดอร์ กับขั้นตอนสั่งตัด 4 ขั้นตอนได้เอง');
 toggle(blocksSec,'showTrust','แสดงแถบจุดเด่นบริการ (ใต้สไลด์หน้าแรก)','ช่วยเพิ่มความน่าเชื่อถือและคีย์เวิร์ด SEO บนหน้าแรก');
 let trustDraft=(Array.isArray(saved.trust)&&saved.trust.length?saved.trust:defaultTrust).map(x=>({title:x.title||'',desc:x.desc||''}));
 const trustWrap=el('div');trustWrap.className='seo-faq-editor';blocksSec.append(trustWrap);
 const trustActs=el('div');trustActs.className='seo-faq-actions';
 trustActs.append(btn('+ เพิ่มจุดเด่น',()=>{if(trustDraft.length>=6){$('msg').textContent='ใส่ได้สูงสุด 6 ข้อ';return}trustDraft.push({title:'',desc:''});renderTrustEditor()}),btn('คืนค่ามาตรฐาน 4 ข้อ',()=>{trustDraft=defaultTrust.map(x=>({...x}));renderTrustEditor()}));
 blocksSec.append(trustActs);
 function renderTrustEditor(){
  trustWrap.replaceChildren();
  trustDraft.forEach((item,idx)=>{
   const row=el('div');row.className='seo-faq-row';
   const head=el('div');head.className='seo-faq-row-head';head.append(el('strong','จุดเด่น '+(idx+1)),btn('ลบ',()=>{trustDraft.splice(idx,1);renderTrustEditor()}));
   const tIn=el('input');tIn.type='text';tIn.maxLength=120;tIn.placeholder='หัวข้อจุดเด่น…';tIn.value=item.title;tIn.oninput=()=>{item.title=tIn.value};
   const dIn=el('input');dIn.type='text';dIn.maxLength=260;dIn.placeholder='คำอธิบายสั้นๆ…';dIn.value=item.desc;dIn.oninput=()=>{item.desc=dIn.value};
   row.append(head,tIn,dIn);trustWrap.append(row);
  });
 }
 renderTrustEditor();
 toggle(blocksSec,'showGuide','แสดงกล่องขั้นตอนสั่งตัด & FAQ (เหนือส่วนท้ายเว็บ)','ช่วยให้ลูกค้าเข้าใจขั้นตอนสั่งผลิตและเพิ่มเนื้อหาให้ Google จัดอันดับได้ดีขึ้น');
 let processDraft=(Array.isArray(saved.process)&&saved.process.length?saved.process:defaultProcess).map(x=>({title:x.title||'',desc:x.desc||''}));
 const processWrap=el('div');processWrap.className='seo-faq-editor';blocksSec.append(processWrap);
 const processActs=el('div');processActs.className='seo-faq-actions';
 processActs.append(btn('+ เพิ่มขั้นตอน',()=>{if(processDraft.length>=6){$('msg').textContent='ใส่ได้สูงสุด 6 ขั้นตอน';return}processDraft.push({title:'',desc:''});renderProcessEditor()}),btn('คืนค่ามาตรฐาน 4 ขั้นตอน',()=>{processDraft=defaultProcess.map(x=>({...x}));renderProcessEditor()}));
 blocksSec.append(processActs);
 function renderProcessEditor(){
  processWrap.replaceChildren();
  processDraft.forEach((item,idx)=>{
   const row=el('div');row.className='seo-faq-row';
   const head=el('div');head.className='seo-faq-row-head';head.append(el('strong','ขั้นตอนที่ '+(idx+1)),btn('ลบ',()=>{processDraft.splice(idx,1);renderProcessEditor()}));
   const tIn=el('input');tIn.type='text';tIn.maxLength=120;tIn.placeholder='ชื่อขั้นตอน…';tIn.value=item.title;tIn.oninput=()=>{item.title=tIn.value};
   const dIn=el('input');dIn.type='text';dIn.maxLength=260;dIn.placeholder='รายละเอียดขั้นตอน…';dIn.value=item.desc;dIn.oninput=()=>{item.desc=dIn.value};
   row.append(head,tIn,dIn);processWrap.append(row);
  });
 }
 renderProcessEditor();
 const preview=section('ตัวอย่างผลค้นหาบน Google','ตัวอย่างจากข้อมูลที่กำลังกรอก ยังไม่เปลี่ยนหน้าเว็บจนกว่าจะกดบันทึก');
 const previewUrl=el('p'),previewTitle=el('h3'),previewDesc=el('p'),warning=el('p');previewTitle.className='seo-preview-title';preview.append(previewUrl,previewTitle,previewDesc,warning);
 function update(){
  const t=controls.title.value.trim(),d=controls.description.value.trim(),u=controls.siteUrl.value.trim(),img=controls.shareImage.value.trim();
  const validFaq=faqDraft.filter(x=>x.q.trim()&&x.a.trim()).length;
  previewUrl.textContent=u||location.origin;
  previewTitle.textContent=t||brandName()||data.hero.title||'หน้าร้าน';
  previewDesc.textContent=d||data.hero.description||'';
  count.textContent='ชื่อหน้า '+t.length+'/120 ตัวอักษร (แนะนำ 35–65) · คำอธิบาย '+d.length+'/320 ตัวอักษร (แนะนำ 100–160)';
  warning.textContent=!controls.enabled.checked?'สถานะหลังบันทึก: เตรียมข้อมูลไว้ ยังไม่นำไปใช้':!controls.allowIndexing.checked?'คำเตือน: เปิดใช้ noindex — หน้าแรกอาจถูกนำออกจากผลค้นหา':'สถานะหลังบันทึก: เปิดใช้ SEO, Sitemap และ JSON-LD Schema พร้อมทำงาน';
  warning.className=controls.enabled.checked&&!controls.allowIndexing.checked?'error':'';
  sitemapNote.textContent=controls.enabled.checked&&controls.allowIndexing.checked&&u?'หลังบันทึก sitemap.xml พร้อมส่งเข้า Google Search Console (รวมวันอัปเดตล่าสุด)':'sitemap จะพร้อมเมื่อเปิดใช้ SEO อนุญาตการค้นหา และกรอกโดเมนหลักแล้ว';
  const checks=[
   [controls.enabled.checked,'เปิดใช้ SEO แล้ว',15],
   [controls.allowIndexing.checked,'อนุญาต Google จัดทำดัชนี',10],
   [t.length>=25&&t.length<=70,'SEO Title ยาวพอดี ('+t.length+' ตัว)',15],
   [d.length>=80&&d.length<=170,'Meta Description ยาวพอดี ('+d.length+' ตัว)',15],
   [/^https:\/\//.test(u),'ตั้ง Canonical URL แล้ว',15],
   [!!img,'มีรูปแชร์ LINE/Facebook',10],
   [!!(controls.phone.value.trim()||controls.address.value.trim()),'ใส่ข้อมูลร้าน Local SEO',10],
   [validFaq>=3,'มี FAQ พร้อมใช้ ('+validFaq+' ข้อ)',10]
  ];
  const score=checks.reduce((sum,[ok,,pts])=>sum+(ok?pts:0),0);
  scoreVal.textContent=score+'/100';
  scoreVal.className=score>=80?'seo-score-num good':score>=50?'seo-score-num mid':'seo-score-num low';
  scoreChecks.replaceChildren();
  for(const [ok,lbl] of checks){const pill=el('span',(ok?'✓ ':'○ ')+lbl);pill.className='seo-check-pill '+(ok?'ok':'todo');scoreChecks.append(pill)}
 }
 form.addEventListener('input',update);update();
 const save=el('button','บันทึกการตั้งค่า SEO');save.type='submit';form.append(save);
 form.onsubmit=async event=>{
  event.preventDefault();save.disabled=true;
  try{
   const payload=Object.fromEntries(Object.entries(controls).map(([key,node])=>[key,node.type==='checkbox'?node.checked:node.value.trim()]));
   payload.faq=faqDraft.map(x=>({q:x.q.trim(),a:x.a.trim()})).filter(x=>x.q||x.a);
   payload.trust=trustDraft.map(x=>({title:x.title.trim(),desc:x.desc.trim()})).filter(x=>x.title||x.desc);
   payload.process=processDraft.map(x=>({title:x.title.trim(),desc:x.desc.trim()})).filter(x=>x.title||x.desc);
   await mutate('seo',payload,'seo');
  }catch(error){$('msg').textContent=error.message;save.disabled=false}
 };
}

function footerPanel(){
 const form=el('form');form.className='panel';panel.append(form);
 const name=field(form,'ชื่อร้านในส่วนท้าย','text');name.required=false;name.maxLength=120;name.value=data.footer.name;
 const label=el('label','ข้อความใต้ชื่อร้าน'),description=el('textarea');
 description.rows=3;description.maxLength=1200;description.value=data.footer.description;label.append(description);form.append(label);
 const save=el('button','บันทึกส่วนท้ายเว็บไซต์');form.append(save);
 form.onsubmit=async event=>{
  event.preventDefault();save.disabled=true;
  try{await mutate('footer',{name:name.value,description:description.value},'footer')}
  catch(error){$('msg').textContent=error.message;save.disabled=false}
 }
}

function faviconPanel(){
 const form=el('form');form.className='panel';panel.append(form);
 form.append(el('h3','แฟวิคอน — ไอคอนบนแท็บเบราว์เซอร์'),el('p','แยกจากโลโก้บนเฮดเดอร์ แนะนำภาพสี่เหลี่ยมจัตุรัส 512 × 512 px แบบ PNG / JPG / WebP สูงสุด 2 MB เมื่อไม่เลือกรูปจะใช้ไอคอนปกเสื้อสีเขียว'));
 const picker=fileField(form);picker.required=false;picker.previousSibling.textContent='แฟวิคอน (PNG / JPG / WebP สูงสุด 2 MB)';
 const samples=el('div');samples.style.cssText='display:flex;flex-wrap:wrap;gap:12px';form.append(samples);
 let objectUrl='';
 function preview(){samples.replaceChildren();for(const [bg,fg] of [['#f4f5f2','#163444'],['#202a32','#ffffff']]){
  const tab=el('div');tab.style.cssText='display:flex;align-items:center;gap:10px;padding:12px 20px;border:1px solid #8eaaa0;border-radius:8px;background:'+bg+';color:'+fg;
  const img=el('img');img.src=objectUrl||data.hero.favicon||'/assets/favicon-default.svg';img.alt='ตัวอย่างแฟวิคอน';img.style.cssText='width:24px;height:24px;object-fit:contain';
  tab.append(img,el('span','SHIRT DEE DEE'));samples.append(tab);
 }}
 picker.onchange=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=picker.files[0]?URL.createObjectURL(picker.files[0]):'';preview()};
 preview();
 const save=el('button','บันทึกแฟวิคอน');form.append(save);
 form.onsubmit=async e=>{e.preventDefault();const file=picker.files[0];if(!file){$('msg').textContent='กรุณาเลือกรูปแฟวิคอน';return}if(file.size>2*1024*1024){$('msg').textContent='แฟวิคอนต้องไม่เกิน 2 MB';return}save.disabled=true;try{await mutate('favicon',{image:file},'hero')}catch(err){$('msg').textContent=err.message;save.disabled=false}};
 form.append(btn('ใช้แฟวิคอนเริ่มต้น',async()=>{try{await mutate('favicon',{remove:true},'hero')}catch(err){$('msg').textContent=err.message}}));
}

function heroPanel(){
 faviconPanel();
 const form=el('form');form.className='panel';panel.append(form);
 const brandWrap=el('label','ชื่อแบรนด์ / เมนูมุมซ้ายบนหน้าเว็บ'),brandInput=el('input');
 brandInput.maxLength=100;brandInput.placeholder='เช่น Shirt-Uniform';
 brandInput.value=data.hero.brand!==undefined?data.hero.brand:brandName();
 brandWrap.append(brandInput);form.append(brandWrap);
 const logoPicker=fileField(form);logoPicker.required=false;logoPicker.previousSibling.textContent='โลโก้บนเฮดเดอร์เท่านั้น (JPG / PNG / WebP)';
 const logoRow=el('div');logoRow.className='extras-qr-row';
 const logoThumb=el('img');logoThumb.alt='โลโก้แบรนด์';
 let removeLogoFlag=false,logoObjectUrl='';
 const clearLogoBtn=btn('ลบโลโก้',()=>{removeLogoFlag=true;logoPicker.value='';if(logoObjectUrl){URL.revokeObjectURL(logoObjectUrl);logoObjectUrl=''}syncLogoThumb()});
 logoRow.append(logoThumb,clearLogoBtn);form.append(logoRow);
 const logoSizes={};
 const logoPreview=el('div');logoPreview.className='header-logo-preview';form.append(logoPreview);
 const logoPreviewImage=el('img');logoPreviewImage.alt='ตัวอย่างโลโก้บนเฮดเดอร์';logoPreview.append(logoPreviewImage);
 const logoHint=el('p','ปรับความกว้าง โลโก้จะคงสัดส่วนเดิมและไม่ถูกตัดภาพ (สูงสุด 20 MB ต่อไฟล์)');form.append(logoHint);
 for(const [key,label,max] of [['logoWidth','ความกว้างโลโก้บนคอมพิวเตอร์',480],['logoMobileWidth','ความกว้างโลโก้บนมือถือ',280]]){
  const wrap=el('label',label+' (px)'),row=el('div');row.className='mobile-range-row';
  const range=el('input'),number=el('input');range.type='range';number.type='number';
  for(const input of [range,number]){input.min=40;input.max=max;input.step=1;input.value=data.hero[key]??44}
  number.required=true;
  range.oninput=()=>{number.value=range.value;syncLogoThumb(key)};
  number.oninput=()=>{if(number.validity.valid){range.value=number.value;syncLogoThumb(key)}};
  row.append(range,number);wrap.append(row);form.append(wrap);logoSizes[key]=number;
 }

 function syncLogoThumb(key='logoWidth'){
  const src=logoObjectUrl||(removeLogoFlag?'':(data.hero.logo||''));
  logoThumb.src=src;logoThumb.hidden=!src;clearLogoBtn.hidden=!src;
  logoPreviewImage.src=src;logoPreview.hidden=!src;logoPreviewImage.style.width=(logoSizes[key]?.valueAsNumber||44)+'px';logoPreviewImage.style.maxWidth='100%';logoPreviewImage.style.height='auto';logoPreview.dataset.device=key==='logoMobileWidth'?'มือถือ':'คอมพิวเตอร์';
 }
 logoPicker.onchange=()=>{removeLogoFlag=false;if(logoObjectUrl){URL.revokeObjectURL(logoObjectUrl);logoObjectUrl=''}const f=logoPicker.files[0];if(f)logoObjectUrl=URL.createObjectURL(f);syncLogoThumb()};
 syncLogoThumb();
 const inputs={},sizes={},weights={};
 for(const [key,label,max] of [['eyebrow','ข้อความเหนือหัวเรื่อง',100],['title','หัวเรื่องหลัก',160],['description','คำอธิบาย',1200],['button','ข้อความบนปุ่ม',80]]){
  const wrapper=el('label',label),input=el(key==='description'||key==='title'?'textarea':'input');
  input.value=data.hero[key];input.maxLength=max;wrapper.append(input);form.append(wrapper);inputs[key]=input;
  const row=el('div');row.className='hero-style-row';form.append(row);
  sizes[key]=sizeField(row,'ขนาดตัวอักษร'+label,data.hero.sizes?.[key]);
  weights[key]=textFormatControl(row,'รูปแบบ'+label,{bold:data.hero.weights?.[key]==='bold',...data.hero.decorations?.[key]});
 }
 const save=el('button','บันทึกข้อความหน้าแรก');form.append(save);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{
  const logoFile=logoPicker.files[0]?readImage(logoPicker.files[0]):null;
  await mutate('hero',{
   brand:brandInput.value,logoWidth:logoSizes.logoWidth.valueAsNumber,logoMobileWidth:logoSizes.logoMobileWidth.valueAsNumber,
   ...Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value])),
   sizes:Object.fromEntries(Object.entries(sizes).map(([key,input])=>[key,input.valueAsNumber])),
   weights:Object.fromEntries(Object.entries(weights).map(([key,sel])=>[key,sel.value])),
   decorations:Object.fromEntries(Object.entries(weights).map(([key,ctrl])=>[key,{italic:ctrl.italic,underline:ctrl.underline}])),
   ...(removeLogoFlag&&!logoFile?{removeLogo:true}:{}),
   ...(logoFile?{image:logoFile}:{})
  },'hero')
 }catch(error){$('msg').textContent=error.message;save.disabled=false}}
}
function desktopPanel(){
 const wrap=el('div');wrap.className='desktop-editor';panel.append(wrap);
 const form=el('form');form.className='panel';wrap.append(form);
 form.append(el('p','ปรับขนาดรูปสไลด์ส่วนเฮดเดอร์และตัวอักษรหน้าแรกบนหน้าจอคอมพิวเตอร์ พร้อมดูตัวอย่างหน้าเว็บแบบเรียลไทม์'));
 const sizes={};
 function rangeField(labelText,min,max,initial){
  const label=el('label',labelText);
  const row=el('div');row.className='mobile-range-row';
  const range=el('input');range.type='range';range.min=min;range.max=max;range.step=1;range.value=initial;
  const num=el('input');num.type='number';num.min=min;num.max=max;num.step=1;num.value=initial;num.required=true;
  range.oninput=()=>{num.value=range.value;syncPreview()};
  num.oninput=()=>{if(num.valueAsNumber>=min&&num.valueAsNumber<=max)range.value=num.value;syncPreview()};
  row.append(range,num);label.append(row);form.append(label);
  return {range,num}
 }
 const curSlideW=data.slideSizes?.width??280,curSlideH=data.slideSizes?.height??210,curSlideFit=data.slideSizes?.fit==='contain'?'contain':'cover';
 const slideOrient=field(form,'แนวภาพสไลด์','',['แนวนอน (Landscape)','แนวตั้ง (Portrait)','สี่เหลี่ยมจัตุรัส (1:1)']);
 slideOrient.options[0].value='landscape';slideOrient.options[1].value='portrait';slideOrient.options[2].value='square';
 slideOrient.value=data.slideSizes?.orientation||(curSlideW===curSlideH?'square':curSlideW>curSlideH?'landscape':'portrait');
 const slideW=rangeField('ความกว้างภาพสไลด์ (px)',120,640,curSlideW);
 const slideH=rangeField('ความสูงภาพสไลด์ (px)',120,640,curSlideH);
 const slideFit=field(form,'การแสดงภาพในกรอบสไลด์','',['เต็มกรอบอัตโนมัติ (Cover)','แสดงครบทั้งภาพไม่ตัดขอบ (Contain)']);
 slideFit.options[0].value='cover';slideFit.options[1].value='contain';slideFit.value=curSlideFit;
 slideOrient.onchange=()=>{
  const w=slideW.num.valueAsNumber||280,h=slideH.num.valueAsNumber||210;
  if(slideOrient.value==='portrait'&&w>=h){const nw=w===h?210:h,nh=w===h?280:w;slideW.range.value=slideW.num.value=String(nw);slideH.range.value=slideH.num.value=String(nh)}
  else if(slideOrient.value==='landscape'&&w<=h){const nw=w===h?280:h,nh=w===h?210:w;slideW.range.value=slideW.num.value=String(nw);slideH.range.value=slideH.num.value=String(nh)}
  else if(slideOrient.value==='square'){const s=Math.max(120,Math.min(640,Math.round((w+h)/2)));slideW.range.value=slideW.num.value=String(s);slideH.range.value=slideH.num.value=String(s)}
  syncPreview()
 };
 slideFit.onchange=syncPreview;
 const slideHome=rangeField('ขนาดรูปสไลด์ส่วนเฮดเดอร์ (%)',40,300,data.slideSizes?.home??100);
 const slideGalleries=rangeField('ขนาดรูปสไลด์ในหมวด (%)',40,300,data.slideSizes?.galleries??100);
 for(const [key,label] of [['eyebrow','ข้อความเหนือหัวเรื่อง'],['title','หัวเรื่องหลัก'],['description','คำอธิบาย'],['button','ข้อความบนปุ่ม']]){
  sizes[key]=rangeField('ขนาด'+label+' (%)',40,300,data.hero.sizes?.[key]??100)
 }
 const actionRow=el('div');actionRow.className='mobile-form-actions';
 const save=el('button','บันทึกการแสดงผลบนเว็บ');
 const reset=btn('คืนค่าเริ่มต้น',()=>{
  slideOrient.value='landscape';slideW.range.value=slideW.num.value='280';slideH.range.value=slideH.num.value='210';slideFit.value='cover';
  slideHome.range.value=slideHome.num.value='100';
  slideGalleries.range.value=slideGalleries.num.value='100';
  for(const key of Object.keys(sizes))sizes[key].range.value=sizes[key].num.value='100';
  syncPreview()
 });
 reset.className='secondary-btn';
 actionRow.append(save,reset);form.append(actionRow);

 // Live desktop web preview
 const previewWrap=el('div');previewWrap.className='desktop-preview-wrap';
 previewWrap.append(el('strong','ตัวอย่างการแสดงผลบนเว็บ (หน้าจอคอมพิวเตอร์)'));
 const frame=el('div');frame.className='desktop-frame';
 const chrome=el('div');chrome.className='desktop-chrome';
 chrome.append(el('i'),el('i'),el('i'),el('span',location.origin+'/'));
 const dNav=el('div');dNav.className='desktop-nav';
 const dBrand=el('strong');renderBrandNode(dBrand,brandName()||'Shirt-Uniform');dNav.append(dBrand);
 const dLinks=el('div');dLinks.className='desktop-nav-links';
 for(const root of data.sections.filter(s=>!s.parentId)){
  const hasKids=data.sections.some(s=>s.parentId===root.id);
  dLinks.append(el('span',root.name+(hasKids?' ⌄':'')));
 }
 dNav.append(dLinks);
 const dHero=el('div');dHero.className='desktop-hero';
 const dSpans={};
 for(const [tag,key] of [['small','eyebrow'],['h1','title'],['p','description'],['a','button']]){
  const node=el(tag);if(tag==='a')node.className='phone-btn';
  const span=el('span',data.hero[key]||'');
  applyTextDecoration(span,data.hero.decorations?.[key]?.italic,data.hero.decorations?.[key]?.underline);const w=data.hero.weights?.[key];if(w==='bold'||w==='normal')span.style.fontWeight=w==='bold'?'700':'400';
  node.append(span);node.hidden=!data.hero[key];
  dHero.append(node);dSpans[key]=span
 }
 const dSlides=el('div');dSlides.className='desktop-slide-strip';
 for(const sl of (data.slides||[]).slice(0,4)){dSlides.append(photo(sl.image,sl.name))}
 const dGrid=el('div');dGrid.className='desktop-grid';
 const sampleImgs=data.sections.flatMap(s=>s.images||[]).slice(0,3);
 for(const im of sampleImgs.length?sampleImgs:(data.slides||[]).slice(0,3).map(s=>({src:s.image,caption:s.name}))){
  dGrid.append(photo(im.src,im.caption||''))
 }
 frame.append(chrome,dNav,dHero,dSlides,dGrid);
 previewWrap.append(frame);wrap.append(previewWrap);

 function syncPreview(){
  for(const [key,pair] of Object.entries(sizes))dSpans[key].style.fontSize=(pair.num.valueAsNumber||100)+'%';
  const w=slideW.num.valueAsNumber||280,h=slideH.num.valueAsNumber||210;
  slideOrient.value=w===h?'square':w>h?'landscape':'portrait';
  dSlides.style.setProperty('--slide-scale',String((slideHome.num.valueAsNumber||100)/100));
  dSlides.style.setProperty('--slide-w',w+'px');
  dSlides.style.setProperty('--slide-h',h+'px');
  dSlides.style.setProperty('--slide-fit',slideFit.value);
 }
 syncPreview();

 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{
   await postChange('hero',{
    ...(data.hero.brand!==undefined?{brand:data.hero.brand}:{}),
    eyebrow:data.hero.eyebrow,title:data.hero.title,description:data.hero.description,button:data.hero.button,
    sizes:Object.fromEntries(Object.entries(sizes).map(([k,pair])=>[k,pair.num.valueAsNumber])),
    ...(data.hero.weights?{weights:data.hero.weights}:{})
   });
   const w=slideW.num.valueAsNumber,h=slideH.num.valueAsNumber;
   const orient=w===h?'square':w>h?'landscape':'portrait';
   await mutate('slide-sizes',{home:slideHome.num.valueAsNumber,galleries:slideGalleries.num.valueAsNumber,orientation:orient,width:w,height:h,fit:slideFit.value},'desktop')
  }catch(error){$('msg').textContent=error.message;save.disabled=false}
 }
}
function mobilePanel(){
 const wrap=el('div');wrap.className='mobile-editor';panel.append(wrap);
 const form=el('form');form.className='panel';wrap.append(form);
 form.append(el('p','ปรับขนาดตัวอักษรและรูปแบบการแสดงผลเฉพาะบนหน้าจอมือถือ (≤ 760px) โดยไม่กระทบหน้าจอคอมพิวเตอร์'));
 const sizes={};
 function rangeField(labelText,min,max,initial){
  const label=el('label',labelText);
  const row=el('div');row.className='mobile-range-row';
  const range=el('input');range.type='range';range.min=min;range.max=max;range.step=1;range.value=initial;
  const num=el('input');num.type='number';num.min=min;num.max=max;num.step=1;num.value=initial;num.required=true;
  range.oninput=()=>{num.value=range.value;syncPreview()};
  num.oninput=()=>{if(num.valueAsNumber>=min&&num.valueAsNumber<=max)range.value=num.value;syncPreview()};
  row.append(range,num);label.append(row);form.append(label);
  return {range,num}
 }
 for(const [key,label] of [['eyebrow','ข้อความเหนือหัวเรื่อง'],['title','หัวเรื่องหลัก'],['description','คำอธิบาย'],['button','ข้อความบนปุ่ม']]){
  const def=data.mobile?.sizes?.[key]??data.hero.sizes?.[key]??100;
  sizes[key]=rangeField('ขนาด'+label+'บนมือถือ (%)',30,300,def)
 }
 const slideHome=rangeField('ขนาดรูปสไลด์หน้าแรกบนมือถือ (%)',40,300,data.mobile?.slideHome??data.slideSizes?.home??100);
 const navMode=field(form,'รูปแบบเมนูด้านบนบนมือถือ','',['ตัดบรรทัดอัตโนมัติ (แบบเดิม)','แสดงบรรทัดเดียว (อยู่ใต้ชื่อแบรนด์)','แสดงบรรทัดเดียวกับชื่อแบรนด์']);
 navMode.options[0].value='wrap';navMode.options[1].value='single';navMode.options[2].value='inline';
 navMode.value=data.mobile?.navInlineBrand?'inline':(data.mobile?.navSingleLine?'single':'wrap');
 const brandFontSize=rangeField('ขนาดชื่อแบรนด์บนมือถือ (%)',50,250,data.mobile?.brandFontSize??100);
 const navFontSize=rangeField('ขนาดตัวอักษรเมนูด้านบนบนมือถือ (%)',50,200,data.mobile?.navFontSize??100);
 navMode.onchange=()=>{
  if(navMode.value==='single'&&navFontSize.num.valueAsNumber===100){navFontSize.range.value=navFontSize.num.value='85'}
  if(navMode.value==='inline'){
   if(brandFontSize.num.valueAsNumber===100)brandFontSize.range.value=brandFontSize.num.value='80';
   if(navFontSize.num.valueAsNumber===100)navFontSize.range.value=navFontSize.num.value='75';
  }
  syncPreview()
 };
 const colsSelect=field(form,'จำนวนคอลัมน์แกลเลอรีบนมือถือ','',['2 คอลัมน์ (แนะนำ)','1 คอลัมน์ (ภาพใหญ่เต็มจอ)']);
 colsSelect.options[0].value='2';colsSelect.options[1].value='1';
 colsSelect.value=String(data.mobile?.columns===1?1:2);
 colsSelect.onchange=syncPreview;

 const actionRow=el('div');actionRow.className='mobile-form-actions';
 const save=el('button','บันทึกการแสดงผลบนมือถือ');
 const reset=btn('ใช้ค่าเดียวกับหน้าจอคอม',()=>{
  for(const key of Object.keys(sizes)){const v=data.hero.sizes?.[key]??100;sizes[key].range.value=sizes[key].num.value=v}
  const sv=data.slideSizes?.home??100;slideHome.range.value=slideHome.num.value=sv;
  navMode.value='wrap';brandFontSize.range.value=brandFontSize.num.value='100';navFontSize.range.value=navFontSize.num.value='100';
  colsSelect.value='2';syncPreview()
 });
 reset.className='secondary-btn';
 actionRow.append(save,reset);form.append(actionRow);

 // Live Samsung Galaxy S26 Ultra (412x915 CSS px) phone preview
 const previewWrap=el('div');previewWrap.className='phone-preview-wrap';
 previewWrap.append(el('strong','ตัวอย่างการแสดงผลบนมือถือ · Galaxy S26 Ultra (412 × 915px)'));
 const frame=el('div');frame.className='phone-frame';
 const pTop=el('div');pTop.className='phone-top';
 const pHeader=el('div');pHeader.className='phone-header';renderBrandNode(pHeader,brandName()||'Shirt-Uniform');
 const pNav=el('div');pNav.className='phone-nav';
 for(const root of data.sections.filter(s=>!s.parentId)){
  const hasKids=data.sections.some(s=>s.parentId===root.id);
  pNav.append(el('span',root.name+(hasKids?' ⌄':'')));
 }
 pTop.append(pHeader,pNav);
 const pHero=el('div');pHero.className='phone-hero';
 const pSpans={};
 for(const [tag,key] of [['small','eyebrow'],['h1','title'],['p','description'],['a','button']]){
  const node=el(tag);if(tag==='a')node.className='phone-btn';
  const span=el('span',data.hero[key]||'');
  applyTextDecoration(span,data.hero.decorations?.[key]?.italic,data.hero.decorations?.[key]?.underline);const w=data.hero.weights?.[key];if(w==='bold'||w==='normal')span.style.fontWeight=w==='bold'?'700':'400';
  node.append(span);node.hidden=!data.hero[key];
  pHero.append(node);pSpans[key]=span
 }
 const pSlides=el('div');pSlides.className='phone-slide-strip';
 for(const sl of (data.slides||[]).slice(0,3)){const im=photo(sl.image,sl.name);pSlides.append(im)}
 const pGrid=el('div');pGrid.className='phone-grid';
 const sampleImgs=data.sections.flatMap(s=>s.images||[]).slice(0,4);
 for(const im of sampleImgs.length?sampleImgs:(data.slides||[]).slice(0,4).map(s=>({src:s.image,caption:s.name}))){
  pGrid.append(photo(im.src,im.caption||''))
 }
 frame.append(pTop,pHero,pSlides,pGrid);
 previewWrap.append(frame);wrap.append(previewWrap);

 function syncPreview(){
  for(const [key,pair] of Object.entries(sizes))pSpans[key].style.fontSize=(pair.num.valueAsNumber||100)+'%';
  pSlides.style.setProperty('--slide-scale',String((slideHome.num.valueAsNumber||100)/100));
  pSlides.style.setProperty('--slide-w',(data.slideSizes?.width??280)+'px');
  pSlides.style.setProperty('--slide-h',(data.slideSizes?.height??210)+'px');
  pSlides.style.setProperty('--slide-fit',data.slideSizes?.fit==='contain'?'contain':'cover');
  pTop.dataset.inline=String(navMode.value==='inline');
  pHeader.style.setProperty('--mobile-brand-scale',String((brandFontSize.num.valueAsNumber||100)/100));
  pNav.dataset.single=String(navMode.value==='single'||navMode.value==='inline');
  pNav.style.fontSize=(navFontSize.num.valueAsNumber||100)+'%';
  pGrid.style.gridTemplateColumns='repeat('+(colsSelect.value==='1'?1:2)+',minmax(0,1fr))';
 }
 syncPreview();

 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{
   await mutate('mobile-display',{
    sizes:Object.fromEntries(Object.entries(sizes).map(([k,pair])=>[k,pair.num.valueAsNumber])),
    slideHome:slideHome.num.valueAsNumber,
    columns:Number(colsSelect.value),
    navSingleLine:navMode.value==='single'||navMode.value==='inline',
    navInlineBrand:navMode.value==='inline',
    navFontSize:navFontSize.num.valueAsNumber,
    brandFontSize:brandFontSize.num.valueAsNumber
   },'mobile')
  }catch(error){$('msg').textContent=error.message;save.disabled=false}
 }
}
let preparingPreviews=false;

function menuOrderPanel(container){
 const box=el('section');box.className='panel';box.append(el('h3','จัดลำดับเมนู'),el('p','ลำดับนี้ใช้ทั้งแถบเมนูด้านบนและหัวข้อด้านล่าง การแก้ไขชื่อหรือรูปจะไม่เปลี่ยนลำดับ'));
 for(const parent of [null,...data.sections.filter(s=>!s.parentId)]){
  const siblings=data.sections.filter(s=>(s.parentId||'')===(parent?.id||''));
  if(!siblings.length)continue;
  box.append(el('h4',parent?'เมนูย่อยของ '+parent.name:'เมนูหลัก'));
  for(const [index,item] of siblings.entries()){
   const line=el('div');line.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0';
   const name=el('span',(index+1)+'. '+item.name);name.style.cssText='flex:1;min-width:150px';line.append(name);
   for(const [step,label] of [[-1,'ขึ้น'],[1,'ลง']]){
    const move=btn(label,async()=>{
     const ids=siblings.map(s=>s.id),previous=[...ids];[ids[index],ids[index+step]]=[ids[index+step],ids[index]];
     for(const b of box.querySelectorAll('button'))b.disabled=true;
     try{await mutate('section-order',{parentId:parent?.id||'',ids,previous},'menus')}
     catch(error){$('msg').textContent=error.message;await refresh();admin('menus')}
    });
    move.disabled=index+step<0||index+step>=siblings.length;move.setAttribute('aria-label',item.name+' เลื่อน'+label);line.append(move);
   }
   box.append(line);
  }
 }
 container.append(box);
}

let menuTaskTab='manage';

function textFormatControl(parent,label,initial={},onChange=()=>{}){
 const group=el('div');group.className='text-format';group.setAttribute('role','group');group.setAttribute('aria-label',label);
 const state={bold:initial.bold===true,italic:initial.italic===true,underline:initial.underline===true},buttons={};
 function sync(){for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(state[key]))}
 for(const [key,letter,title] of [['bold','B','ตัวหนา'],['italic','I','ตัวเอียง'],['underline','U','ขีดเส้นใต้']]){
  const b=btn(letter,()=>{state[key]=!state[key];sync();group.dispatchEvent(new Event('change'));onChange()});
  b.title=title;b.setAttribute('aria-label',label+' '+title);b.className='format-'+key;buttons[key]=b;group.append(b);
 }
 const wrap=el('div');wrap.append(el('span',label),group);parent.append(wrap);sync();
 return {
  get value(){return state.bold?'bold':'normal'},set value(v){state.bold=v==='bold';sync()},
  get italic(){return state.italic},set italic(v){state.italic=!!v;sync()},
  get underline(){return state.underline},set underline(v){state.underline=!!v;sync()},
  addEventListener:(...args)=>group.addEventListener(...args)
 };
}
function applyTextDecoration(node,italic,underline){node.style.fontStyle=italic?'italic':'normal';node.style.textDecoration=underline?'underline':'none'}

function menuTaskPanels(container){
 const definitions=[['manage','จัดการเนื้อหา'],['order','จัดลำดับเมนู'],['create','เพิ่มเมนู'],['tools','เครื่องมือรูปภาพ']];
 const tabs=el('div');tabs.className='menu-task-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','งานเมนูและเนื้อหา');container.append(tabs);
 const areas={},buttons={};
 function select(key,focus=false){
  menuTaskTab=key;
  for(const [id] of definitions){
   const active=id===key;areas[id].hidden=!active;buttons[id].setAttribute('aria-selected',String(active));buttons[id].tabIndex=active?0:-1;
  }
  if(focus)buttons[key].focus();
 }
 for(const [key,title] of definitions){
  const area=el('section');area.id='menu-task-panel-'+key;area.className='menu-task-panel';area.setAttribute('role','tabpanel');area.tabIndex=0;area.setAttribute('aria-labelledby','menu-task-tab-'+key);
  const button=btn(title,()=>select(key));button.id='menu-task-tab-'+key;button.setAttribute('role','tab');button.setAttribute('aria-controls',area.id);
  button.onkeydown=e=>{
   const index=definitions.findIndex(([id])=>id===key);
   let next;
   if(e.key==='ArrowRight')next=(index+1)%definitions.length;
   if(e.key==='ArrowLeft')next=(index+definitions.length-1)%definitions.length;
   if(e.key==='Home')next=0;if(e.key==='End')next=definitions.length-1;
   if(next!==undefined){e.preventDefault();select(definitions[next][0],true)}
  };
  areas[key]=area;buttons[key]=button;tabs.append(button);container.append(area);
 }
 select(menuTaskTab);
 return areas;
}

function menuPanel(direct=false){
 const areas=direct?{manage:panel,create:panel,tools:panel}:menuTaskPanels(panel);
 if(!direct)menuOrderPanel(areas.order);

 if(!direct){
  const status=el('p');status.setAttribute('role','status');
  const prepare=btn('สร้างรูปตัวอย่างสำหรับรูปเดิม',async()=>{
   if(preparingPreviews)return;preparingPreviews=true;prepare.disabled=true;
   try{
    const response=await fetch('/api/preview-queue');if(!response.ok)throw Error('โหลดรายการรูปไม่สำเร็จ');
    const paths=await response.json();let done=0,failed=0;
    for(const [index,src] of paths.entries()){
     status.textContent='กำลังปรับรูป '+(index+1)+' / '+paths.length;
     try{const original=await fetch(src);if(!original.ok)throw Error();const image=await makePreview(await original.blob());await postChange('photo-preview',{src,image});done++}catch{failed++}
    }
    status.textContent=paths.length?'สร้างรูปตัวอย่างแล้ว '+done+' รูป · ไม่สำเร็จ '+failed+' รูป':'รูปเดิมมีรูปตัวอย่างครบแล้ว'
   }catch(error){status.textContent=error.message}finally{preparingPreviews=false;prepare.disabled=false}
  });
  areas.tools.append(el('h3','เครื่องมือรูปภาพ'),el('p','สร้างรูปตัวอย่างขนาดเล็กสำหรับรูปเดิม เพื่อช่วยให้หน้าร้านโหลดเร็วขึ้น'),prepare,status)
 }

 const create=el('form');create.className='panel';areas.create.append(create);
 const roots=data.sections.filter(s=>!s.parentId);
 const parents=field(create,'ตำแหน่งเมนู','',['เมนูหลัก',...roots.map(s=>'เมนูย่อยของ '+s.name)]);
 const name=field(create,'ชื่อเมนูใหม่','text');name.maxLength=80;
 const fields=menuContentFields(create);const add=el('button','เพิ่มเมนู');create.append(add);
 create.onsubmit=async e=>{e.preventDefault();add.disabled=true;try{await mutate('section',{parentId:roots[parents.selectedIndex-1]?.id||'',name:name.value,layout:fields.layout.value,text:fields.text.value},'menus')}catch(err){$('msg').textContent=err.message;add.disabled=false}};
 if(!roots.length){areas.manage.append(el('p','ยังไม่มีเมนู เลือกแท็บ “เพิ่มเมนู” เพื่อเริ่มต้น'));return;}
 const entries=roots.flatMap(s=>[s,...data.sections.filter(c=>c.parentId===s.id)]);
 const labels=entries.map(s=>s.parentId?roots.find(p=>p.id===s.parentId).name+' › '+s.name:s.name);
 const isContactSection=s=>Boolean(s&&(s.id==='order-contact'||s.anchor==='contact'||/ติดต่อ/.test(s.name||'')));
 const hasExtrasData=s=>Boolean(s?.extras&&(s.extras.mapUrl||s.extras.lineQr||s.extras.textQr||s.extras.lineId||s.extras.lineUrl));

 const manageWrap=el('div');manageWrap.className='panel';areas.manage.append(manageWrap);
 if(direct)panel.insertBefore(manageWrap,create);
 const selected=el('select');for(const label of labels)selected.append(el('option',label));
 const rootPicker=field(manageWrap,'เลือกหัวข้อใหญ่','',roots.map(s=>s.name));
 const subnav=el('div');subnav.className='category-tabs';subnav.setAttribute('role','group');subnav.setAttribute('aria-label','เลือกหมวดที่ต้องการจัดการ');
 const activeCategory=el('p');activeCategory.className='category-target';activeCategory.setAttribute('aria-live','polite');
 manageWrap.append(subnav,activeCategory);
 function syncCategoryTabs(){
  const s=current(),root=roots.find(r=>r.id===(s.parentId||s.id));
  rootPicker.selectedIndex=roots.indexOf(root);subnav.replaceChildren();
  const children=entries.filter(c=>c.parentId===root.id);
  for(const item of [root,...children]){
   const b=btn((item.id===root.id?'เนื้อหาเมนูหลัก':item.name)+' ('+item.images.length+')'+(item.locked?' 🔒':''),()=>{
    if(selected.disabled)return;
    selected.selectedIndex=entries.indexOf(item);selected.onchange();
    subnav.querySelector('[aria-pressed="true"]')?.focus();
   });
   b.setAttribute('aria-pressed',String(item.id===s.id));b.disabled=selected.disabled;subnav.append(b);
  }
  activeCategory.textContent='กำลังจัดการ: '+labels[selected.selectedIndex];
 }
 rootPicker.onchange=()=>{
  const root=roots[rootPicker.selectedIndex],target=entries.find(s=>s.parentId===root.id)||root;
  selected.selectedIndex=entries.indexOf(target);selected.onchange();
 };
 const current=()=>entries[selected.selectedIndex];
 const portfolio=roots.find(s=>s.order===0||s.id==='portfolio'||s.name==='ผลงานของเรา');
 const initial=entries.find(s=>s.id===selectedMenuId)||entries.find(s=>s.parentId===portfolio?.id)||portfolio||entries[0];
 selected.selectedIndex=entries.indexOf(initial);


 const lockStatus=el('p');lockStatus.setAttribute('role','status');
 const lockButton=btn('',async()=>{
  const s=current();
  if(!confirm((s.locked?'เปิด':'ปิด')+'การแก้ไข “'+s.name+'”? เมนูย่อยจะใช้สถานะของตัวเอง'))return;
  lockButton.disabled=true;
  try{await mutate('section-lock',{id:s.id,locked:!s.locked},direct?'menu-'+s.id:'menus')}
  catch(error){$('msg').textContent=error.message;lockButton.disabled=false}
 });
 manageWrap.append(lockStatus,lockButton);
 const tabBar=el('div');tabBar.className='menu-tabs';manageWrap.append(tabBar);
 const tabPhotosBtn=btn('จัดการรูปภาพ',()=>setMenuTab('photos'));
 const tabUploadBtn=btn('เพิ่มรูปใหม่',()=>setMenuTab('upload'));
 const tabSettingsBtn=btn('ตั้งค่าหมวดนี้',()=>setMenuTab('settings'));
 tabBar.append(tabPhotosBtn,tabUploadBtn,tabSettingsBtn);

 const preview=el('section');preview.className='menu-preview';manageWrap.append(preview);
 const edit=el('form');edit.className='panel';manageWrap.append(edit);
 const title=field(edit,'ชื่อเมนู','text'),settings=menuContentFields(edit);
 title.maxLength=80;
 const textWeightSel=textFormatControl(edit,'รูปแบบข้อความในหมวดนี้');
 function secSizeControl(parent,labelText){
  const label=el('label',labelText);
  const row=el('div');row.className='mobile-range-row';
  const range=el('input');range.type='range';range.min=50;range.max=250;range.step=1;range.value='100';
  const num=el('input');num.type='number';num.min=50;num.max=250;num.step=1;num.value='100';num.required=true;
  range.oninput=()=>{num.value=range.value;syncFontPreview()};
  num.oninput=()=>{if(num.valueAsNumber>=50&&num.valueAsNumber<=250)range.value=num.value;syncFontPreview()};
  const reset=el('button','100%');reset.type='button';reset.className='font-reset';reset.title='กลับเป็นขนาดปกติ';
  reset.onclick=()=>{range.value=num.value='100';syncFontPreview()};
  row.append(range,num,reset);label.append(row);parent.append(label);
  return {range,num}
 }
 const secFontRow=el('div');secFontRow.className='slide-dim-grid';edit.append(secFontRow);
 const titleSizeCtrl=secSizeControl(secFontRow,'ขนาดฟอนต์ชื่อหัวข้อ / เมนูย่อย (%)');
 const textSizeCtrl=secSizeControl(secFontRow,'ขนาดฟอนต์ข้อความในหมวดนี้ (%)');
 const fontPreview=el('div');fontPreview.className='font-size-preview';fontPreview.setAttribute('aria-live','polite');
 const fpHead=el('div');fpHead.className='fp-head';
 fpHead.append(el('strong','ตัวอย่างก่อนบันทึก'),el('span','ยังไม่แสดงบนหน้าเว็บจนกว่าจะกด “บันทึกการแก้ไข”'));
 const fpTitle=el('h2');fpTitle.className='fp-title';
 const fpPills=el('div');fpPills.className='fp-pills';
 const fpPill=el('span');fpPill.className='fp-pill active';const fpPillNormal=el('span','เมนูอื่น (100%)');fpPillNormal.className='fp-pill';
 fpPills.append(fpPill,fpPillNormal);
 const fpText=el('p');fpText.className='fp-text';
 const fpMeta=el('div');fpMeta.className='fp-meta';
 fontPreview.append(fpHead,fpTitle,fpPills,fpText,fpMeta);edit.append(fontPreview);
 function syncFontPreview(){
  const clamp=v=>Math.min(250,Math.max(50,Number.isFinite(v)?v:100));
  const ts=clamp(titleSizeCtrl.num.valueAsNumber),xs=clamp(textSizeCtrl.num.valueAsNumber);
  const name=title.value.trim()||'ชื่อหัวข้อ';
  fpTitle.textContent=name;fpTitle.style.setProperty('--sec-title-scale',String(ts/100));
  fpPill.textContent=name;fpPill.style.fontSize=ts+'%';
  const sample=(settings.text.value||'').trim();
  fpText.textContent=sample?(sample.length>180?sample.slice(0,180)+'…':sample):'ตัวอย่างข้อความในหมวดนี้ เสื้อเชิ้ตยูนิฟอร์มคุณภาพดี ตัดเย็บตามขนาด รองรับงานองค์กรทุกรูปแบบ';
  applyTextDecoration(fpText,textWeightSel.italic,textWeightSel.underline);fpText.style.fontSize=xs+'%';fpText.dataset.weight=textWeightSel.value==='bold'?'bold':'normal';
  const tag=v=>v===100?'ขนาดปกติ':v<100?'เล็กลง '+(100-v)+'%':'ใหญ่ขึ้น '+(v-100)+'%';
  fpMeta.textContent='หัวข้อ / เมนูย่อย: '+ts+'% ('+tag(ts)+') · ข้อความ: '+xs+'% ('+tag(xs)+')';
 }
 title.addEventListener('input',syncFontPreview);settings.text.addEventListener('input',syncFontPreview);textWeightSel.addEventListener('change',syncFontPreview);

 const textQrBox=el('div');textQrBox.className='extras-editor';
 textQrBox.append(el('h4','LINE Official QR Code (แสดงในส่วนข้อความหน้าเว็บ)'));
 const lineGrid=el('div');lineGrid.className='extras-grid-2';textQrBox.append(lineGrid);
 const textQrLabel=field(lineGrid,'หัวข้อกล่อง LINE (ถ้ามี)','text');textQrLabel.required=false;textQrLabel.maxLength=120;textQrLabel.placeholder='LINE Official';
 const lineId=field(lineGrid,'LINE ID (เช่น @shirtuniform)','text');lineId.required=false;lineId.maxLength=80;lineId.placeholder='@shirtuniform';
 const lineUrl=field(textQrBox,'ลิงก์เพิ่มเพื่อน LINE (ถ้ามี เช่น https://lin.ee/...)','text');lineUrl.required=false;lineUrl.maxLength=300;lineUrl.placeholder='https://lin.ee/... (ถ้าไม่ใส่จะสร้างลิงก์จาก LINE ID ให้อัตโนมัติ)';
 const textQrPicker=fileField(textQrBox);textQrPicker.required=false;textQrPicker.previousSibling.textContent='อัปโหลดรูป LINE Official QR Code (JPG / PNG / WebP)';
 const textQrRow=el('div');textQrRow.className='extras-qr-row';
 const textQrThumb=el('img');textQrThumb.alt='LINE Official QR Code';textQrThumb.hidden=true;
 let removeTextQrFlag=false,textQrObjectUrl='';
 const clearTextQrBtn=btn('ลบรูป LINE QR Code',()=>{removeTextQrFlag=true;textQrPicker.value='';if(textQrObjectUrl){URL.revokeObjectURL(textQrObjectUrl);textQrObjectUrl=''}syncExtrasPreview()});
 clearTextQrBtn.hidden=true;
 textQrRow.append(textQrThumb,clearTextQrBtn);textQrBox.append(textQrRow);
 const textQrPreview=el('div');textQrBox.append(textQrPreview);
 edit.append(textQrBox);

 const extrasBox=el('div');extrasBox.className='extras-editor';
 extrasBox.append(el('h4','Google Maps และรูปภาพเพิ่มเติม (แสดงคู่กับแผนที่)'));
 const posGrid=el('div');posGrid.className='extras-grid-2';extrasBox.append(posGrid);
 const exPos=field(posGrid,'ตำแหน่งในหน้านี้','',['ด้านล่าง (ใต้ข้อความและรูปภาพ)','ด้านบน (ใต้ชื่อหมวด / เหนือรูปภาพ)']);
 exPos.options[0].value='bottom';exPos.options[1].value='top';
 const exLayout=field(posGrid,'การจัดวางแผนที่และรูปภาพ','',['วางคู่กัน: แผนที่ซ้าย / รูปภาพขวา','วางคู่กัน: รูปภาพซ้าย / แผนที่ขวา','เรียงบน-ล่าง (เต็มความกว้าง)','จัดกึ่งกลาง (ขนาดกะทัดรัด)']);
 exLayout.options[0].value='side';exLayout.options[1].value='side-reverse';exLayout.options[2].value='stacked';exLayout.options[3].value='center';
 const mapInput=field(extrasBox,'ลิงก์ Google Maps, โค้ด <iframe> หรือชื่อสถานที่ / พิกัด','text');mapInput.required=false;mapInput.maxLength=2000;mapInput.placeholder='วางโค้ด <iframe ...>, ลิงก์ Google Maps หรือพิมพ์พิกัด เช่น 13.7465, 100.5347';
 const mapTitle=field(extrasBox,'หัวข้อแผนที่ (ถ้ามี)','text');mapTitle.required=false;mapTitle.maxLength=120;mapTitle.placeholder='แผนที่ร้าน';
 const mapBtns=el('div');mapBtns.className='extras-btn-row';
 const sampleMapBtn=btn('ใส่ตัวอย่างแผนที่ปักหมุด (กรุงเทพฯ)',()=>{mapInput.value='https://maps.google.com/maps?q=13.7465,100.5347&z=16&output=embed';if(!mapTitle.value.trim())mapTitle.value='แผนที่ร้าน';syncExtrasPreview()});
 const clearMapBtn=btn('ล้างแผนที่',()=>{mapInput.value='';syncExtrasPreview()});
 mapBtns.append(sampleMapBtn,clearMapBtn);extrasBox.append(mapBtns);
 const lineLabel=field(extrasBox,'หัวข้อรูปภาพเพิ่มเติม (ถ้ามี)','text');lineLabel.required=false;lineLabel.maxLength=120;lineLabel.placeholder='หน้าร้าน / ตัวอย่างผลงาน';
 const qrPicker=fileField(extrasBox);qrPicker.required=false;qrPicker.previousSibling.textContent='อัปโหลดรูปภาพแสดงคู่กับแผนที่ (JPG / PNG / WebP)';
 const qrRow=el('div');qrRow.className='extras-qr-row';
 const qrThumb=el('img');qrThumb.alt='รูปภาพเพิ่มเติม';qrThumb.hidden=true;
 let removeQrFlag=false,qrObjectUrl='';
 const clearQrBtn=btn('ลบรูปภาพเพิ่มเติม',()=>{removeQrFlag=true;qrPicker.value='';if(qrObjectUrl){URL.revokeObjectURL(qrObjectUrl);qrObjectUrl=''}syncExtrasPreview()});
 clearQrBtn.hidden=true;
 qrRow.append(qrThumb,clearQrBtn);extrasBox.append(qrRow);
 const extrasPreview=el('div');extrasBox.append(extrasPreview);
 edit.append(extrasBox);
 function activeQrSrc(){
  if(qrObjectUrl)return qrObjectUrl;
  return removeQrFlag?'':(current().extras?.lineQr||'')
 }
 function activeTextQrSrc(){
  if(textQrObjectUrl)return textQrObjectUrl;
  return removeTextQrFlag?'':(current().extras?.textQr||'')
 }
 function syncExtrasPreview(){
  const qrSrc=activeQrSrc(),textQrSrc=activeTextQrSrc();
  qrThumb.src=qrSrc;qrThumb.hidden=!qrSrc;clearQrBtn.hidden=!qrSrc;
  textQrThumb.src=textQrSrc;textQrThumb.hidden=!textQrSrc;clearTextQrBtn.hidden=!textQrSrc;
  textQrPreview.replaceChildren();
  const lineNode=renderTextLineCard({textQr:textQrSrc,textQrLabel:textQrLabel.value.trim(),lineId:lineId.value.trim(),lineUrl:lineUrl.value.trim()});
  if(lineNode){textQrPreview.append(el('small','ตัวอย่างกล่อง LINE Official ที่แสดงในส่วนข้อความ'),lineNode)}
  extrasPreview.replaceChildren();
  const node=renderSectionExtras({
   mapUrl:mapInput.value,mapTitle:mapTitle.value.trim(),
   lineQr:qrSrc,lineLabel:lineLabel.value.trim(),
   position:exPos.value,layout:exLayout.value
  });
  if(node){
   const label=el('small','ตัวอย่างการแสดงผลแผนที่และรูปภาพ ('+(exPos.value==='top'?'แสดงด้านบนของหมวด':'แสดงด้านล่างของหมวด')+')');
   extrasPreview.append(label,node)
  }
 }
 for(const ctrl of [exPos,exLayout,mapInput,mapTitle,lineLabel,textQrLabel,lineId,lineUrl]){ctrl.oninput=syncExtrasPreview;ctrl.onchange=syncExtrasPreview}
 qrPicker.onchange=()=>{
  removeQrFlag=false;
  if(qrObjectUrl){URL.revokeObjectURL(qrObjectUrl);qrObjectUrl=''}
  const f=qrPicker.files[0];if(f)qrObjectUrl=URL.createObjectURL(f);
  syncExtrasPreview()
 };
 textQrPicker.onchange=()=>{
  removeTextQrFlag=false;
  if(textQrObjectUrl){URL.revokeObjectURL(textQrObjectUrl);textQrObjectUrl=''}
  const f=textQrPicker.files[0];if(f)textQrObjectUrl=URL.createObjectURL(f);
  syncExtrasPreview()
 };

 const form=el('form');form.className='panel batch-upload';manageWrap.append(form);
 form.append(el('h3','เพิ่มรูปในหมวด'));
 const menu=field(form,'หมวดปลายทาง','',labels);menu.parentElement.hidden=true;menu.parentElement.style.display='none';
 const uploadTarget=el('p');uploadTarget.className='category-target';form.append(uploadTarget);

 let activeMenuTab='photos';
 function setMenuTab(tab){
  activeMenuTab=tab;
  preview.hidden=tab!=='photos';
  form.hidden=tab!=='upload';
  edit.hidden=tab!=='settings';
  tabPhotosBtn.setAttribute('aria-pressed',String(tab==='photos'));
  tabUploadBtn.setAttribute('aria-pressed',String(tab==='upload'));
  tabSettingsBtn.setAttribute('aria-pressed',String(tab==='settings'));
 }

 let uploadReady=false;
 selected.onchange=()=>{
  if(uploadReady&&current().id!==selectedMenuId&&queue.length){
   if(queue.some(row=>!row.done)&&!confirm('มีรูปที่ยังไม่อัปโหลด ต้องการล้างรายการก่อนเปลี่ยนหมวดหรือไม่?')){selected.selectedIndex=entries.findIndex(s=>s.id===selectedMenuId);menu.selectedIndex=selected.selectedIndex;syncCategoryTabs();return}
   queue.splice(0);list.replaceChildren();summary.textContent='';
  }
  const s=current();selectedMenuId=s.id;menu.selectedIndex=selected.selectedIndex;syncCategoryTabs();uploadTarget.textContent='อัปโหลดไปที่: '+labels[selected.selectedIndex];renderMenuPreview(preview,s);
  lockStatus.textContent=(s.locked?'🔒 ปิดการแก้ไข: ':'เปิดการแก้ไข: ')+labels[selected.selectedIndex];lockButton.textContent=s.locked?'เปิดการแก้ไขเมนูนี้':'ปิดการแก้ไขเมนูนี้';
  edit.inert=!!s.locked;edit.style.opacity=s.locked?'.55':'';
  form.dataset.locked=String(!!s.locked);
  const totalPhotos=s.images.length;
  tabPhotosBtn.textContent='จัดการรูปภาพ ('+totalPhotos+' รูป)';
  const showMasterExtras=isContactSection(s)||hasExtrasData(s);
  textQrBox.hidden=!showMasterExtras;
  extrasBox.hidden=!showMasterExtras;
  title.value=s.name;settings.layout.value=s.layout||'gallery';settings.text.value=s.text||'';settings.layout.onchange();
  textWeightSel.value=s.textWeight==='bold'?'bold':'normal';textWeightSel.italic=s.textItalic;textWeightSel.underline=s.textUnderline;
  const ts=Number.isInteger(s.titleSize)?s.titleSize:100,txs=Number.isInteger(s.textSize)?s.textSize:100;
  titleSizeCtrl.range.value=titleSizeCtrl.num.value=String(ts);
  textSizeCtrl.range.value=textSizeCtrl.num.value=String(txs);
  syncFontPreview();
  const ex=s.extras||{};
  exPos.value=ex.position==='top'?'top':'bottom';
  exLayout.value=['side','side-reverse','stacked','center'].includes(ex.layout)?ex.layout:'side';
  mapInput.value=ex.mapUrl||'';mapTitle.value=ex.mapTitle||'';
  lineLabel.value=ex.lineLabel||'';textQrLabel.value=ex.textQrLabel||'';lineId.value=ex.lineId||'';lineUrl.value=ex.lineUrl||'';
  removeQrFlag=false;qrPicker.value='';if(qrObjectUrl){URL.revokeObjectURL(qrObjectUrl);qrObjectUrl=''}
  removeTextQrFlag=false;textQrPicker.value='';if(textQrObjectUrl){URL.revokeObjectURL(textQrObjectUrl);textQrObjectUrl=''}
  syncExtrasPreview();
  setMenuTab((s.layout==='text'||(isContactSection(s)&&totalPhotos===0))?'settings':'photos');
  if(uploadReady)update();
 };
 const saveEdit=el('button','บันทึกการแก้ไข');edit.append(saveEdit);
 edit.onsubmit=async e=>{
  e.preventDefault();saveEdit.disabled=true;
  try{
   const s=current();
   const showMasterExtras=isContactSection(s)||hasExtrasData(s);
   const qrFile=showMasterExtras&&qrPicker.files[0]?readImage(qrPicker.files[0]):null;
   const textQrFile=showMasterExtras&&textQrPicker.files[0]?readImage(textQrPicker.files[0]):null;
   await mutate('section-content',{
    id:s.id,name:title.value,text:settings.text.value,layout:settings.layout.value,textWeight:textWeightSel.value,textItalic:textWeightSel.italic,textUnderline:textWeightSel.underline,
    titleSize:titleSizeCtrl.num.valueAsNumber,textSize:textSizeCtrl.num.valueAsNumber,
    ...(showMasterExtras?{
     extras:{
      mapUrl:mapInput.value,mapTitle:mapTitle.value,
      lineId:lineId.value,lineUrl:lineUrl.value,lineLabel:lineLabel.value,textQrLabel:textQrLabel.value,
      position:exPos.value,layout:exLayout.value
     },
     ...(removeQrFlag&&!qrFile?{removeLineQr:true}:{}),
     ...(removeTextQrFlag&&!textQrFile?{removeTextQr:true}:{}),
     ...(qrFile?{image:qrFile}:{}),
     ...(textQrFile?{textQrImage:textQrFile}:{})
    }:{})
   },direct?'menu-'+s.id:'menus')
  }catch(err){$('msg').textContent=err.message;saveEdit.disabled=false}
 };
 edit.append(btn('ลบเมนู',async()=>{const s=current();if(!confirm('ย้าย “'+s.name+'” และเมนูย่อยไปถังขยะ?'))return;
  try{await mutate('remove',{target:'section',id:s.id},'menus')}catch(err){$('msg').textContent=err.message}
 }));
 menu.onchange=()=>{selected.selectedIndex=menu.selectedIndex;selected.onchange()};selected.onchange();
 const picker=fileField(form);picker.multiple=true;picker.required=false;
 const common=field(form,'คำอธิบายร่วม (ถ้ามี)','text');common.required=false;common.maxLength=1200;
 const queue=[],list=el('div'),summary=el('p');summary.setAttribute('role','status');list.className='upload-list';
 let busy=false;
 const fill=btn('เติมเฉพาะรูปที่ยังว่าง',()=>{for(const row of queue)if(!row.done&&!row.detail.value.trim())row.detail.value=common.value});
 const send=el('button');form.append(fill,list,summary,send);
 function update(){
  const pending=queue.filter(row=>!row.done).length;
  send.textContent='อัปโหลด '+pending+' รูป';send.disabled=busy||!pending||current().locked;
  for(const control of [picker,menu,selected,common,fill])control.disabled=busy||(current().locked&&![menu,selected].includes(control));
  rootPicker.disabled=busy;for(const b of subnav.querySelectorAll('button'))b.disabled=busy;
  for(const row of queue){row.retry.disabled=busy;row.remove.disabled=busy;row.detail.disabled=busy||row.done;row.caption.disabled=busy||row.done}
 }
 picker.onchange=()=>{
  for(const file of picker.files){
   const card=el('article'),url=URL.createObjectURL(file),img=photo(url,file.name);
   img.onload=img.onerror=()=>URL.revokeObjectURL(url);
   const body=el('div'),name=el('strong',file.name);card.append(img,body);body.append(name);
   const caption=field(body,'คำบรรยายภาพ (ถ้ามี)','text');caption.required=false;caption.maxLength=160;
   const detail=detailField(body),status=el('p','รออัปโหลด');status.setAttribute('role','status');
   const row={file,card,caption,detail,status,meter:uploadMeter(body,file),done:false,id:crypto.randomUUID()};
   row.retry=btn('ลองอีกครั้ง',()=>run([row]));row.retry.hidden=true;
   row.remove=btn('เอาออก',()=>{queue.splice(queue.indexOf(row),1);card.remove();update()});
   body.append(status,row.retry,row.remove);list.append(card);queue.push(row)
  }
  picker.value='';update()
 };
 async function run(rows){
  if(current().locked){$('msg').textContent='เมนูนี้ปิดการแก้ไขอยู่';return}
  if(busy)return;busy=true;update();
  const target=entries[menu.selectedIndex].id;
  for(const row of rows){
   if(row.done)continue;
   row.meter(0);row.status.textContent='กำลังเตรียมและอัปโหลด';row.retry.hidden=true;
   try{
    const image=await readImage(row.file);
    await postChange('section-photo',{id:row.target||target,uploadId:row.id,caption:row.caption.value,detail:row.detail.value,image},row.meter);
    row.done=true;row.status.textContent='อัปโหลดแล้ว';row.remove.hidden=true
   }catch(error){row.target ||= target;row.status.textContent=error.message;row.retry.hidden=false}
  }
  try{await refresh();const active=data.sections.find(s=>s.id===current().id);if(active)renderMenuPreview(preview,active)}
  catch(error){$('msg').textContent=error.message}
  summary.textContent='อัปโหลดสำเร็จ '+queue.filter(row=>row.done).length+' จาก '+queue.length+' รูป';
  busy=false;update()
 }
 form.onsubmit=e=>{e.preventDefault();run(queue.filter(row=>!row.done))};uploadReady=true;update()
}
function fileField(form){const n=field(form,'รูปภาพ (JPG, PNG, WebP สูงสุด 20 MB)','file');n.accept='image/jpeg,image/png,image/webp';return n}
const fileMeters=new WeakMap();
function uploadMeter(parent,file){
 const box=el('div'),bar=el('progress'),label=el('span','0%');
 bar.max=100;bar.value=0;bar.setAttribute('aria-label','อัปโหลด '+file.name);
 bar.style.cssText='width:min(100%,18rem);accent-color:#22694f';box.style.cssText='display:flex;align-items:center;gap:.75rem;margin-block:.5rem';
 box.append(bar,label);parent.append(box);
 return (percent,saved=false)=>{if(percent===null){bar.removeAttribute('value');label.textContent='กำลังส่ง'}else{bar.value=percent;label.textContent=saved?'100%':percent===100?'100% · กำลังบันทึก':percent+'%'}}
}
function readFile(n){
 const file=readImage(n.files[0]);
 n.parentElement.parentElement.querySelector('[data-single-meter]')?.remove();
 const holder=el('div');holder.dataset.singleMeter='';n.parentElement.after(holder);
 fileMeters.set(file,uploadMeter(holder,file));return file
}
function readImage(f){if(f.size>20*1024*1024)throw Error('กรุณาเลือกรูปขนาดไม่เกิน 20 MB');return f}
function renderInsights(area,stats,onRange){
 const box=el('section');box.className='insights-panel';box.append(el('h3','วิเคราะห์ความสนใจของลูกค้า'));
 box.append(el('p','นับการคลิก ไม่ใช่จำนวนลูกค้าหรือยอดขาย • หมวดนับเมื่อคลิกเลือก ไม่ใช่การเลื่อนผ่าน • แหล่งที่มาและอุปกรณ์นับการเปิดหน้าที่ผ่านการจำกัดความถี่'));
 const range=el('select');range.setAttribute('aria-label','ช่วงเวลาวิเคราะห์');for(const days of [7,30,90]){const opt=el('option',days+' วันล่าสุด');opt.value=days;range.append(opt)}range.value=stats?.days||30;range.onchange=()=>onRange(Number(range.value));box.append(range);
 const tabs=el('div');tabs.className='filters';const content=el('div');content.setAttribute('aria-live','polite');box.append(tabs,content);area.append(box);
 const labels={line:'LINE',phone:'โทรศัพท์',email:'อีเมล',google:'Google',social:'Facebook / Instagram',other:'เว็บไซต์อื่น',direct:'เข้าตรง / ไม่ทราบแหล่งที่มา',mobile:'มือถือ',desktop:'คอมพิวเตอร์',tablet:'แท็บเล็ต'};
 function draw(kind){
 for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.kind===kind));content.replaceChildren();
 if(!stats?.available){content.append(el('p','ระบบวิเคราะห์ยังไม่พร้อมใช้งาน ต้องเชื่อมต่อฐานข้อมูล D1'));return}
 content.append(el('p',stats.firstDay?'เริ่มเก็บข้อมูลวันที่ '+stats.firstDay+' • ไม่รวมยอดสะสมเดิม':'ยังไม่มีข้อมูล เริ่มนับเมื่อมีการใช้งานหน้าร้าน'));
 const kinds=kind==='interest'?['category','image']:[kind];
 for(const type of kinds){
 if(kind==='interest')content.append(el('h4',type==='category'?'หมวดที่ถูกคลิกเลือก':'รูปที่ถูกเปิดดู'));
 const rows=stats.rows.filter(r=>r.kind===type);const total=rows.reduce((n,r)=>n+Number(r.count),0);
 if(!rows.length){content.append(el('p','ยังไม่มีข้อมูลในช่วงเวลานี้'));continue}
 const list=el('ol');list.className='insight-ranking';
 for(const row of rows.slice(0,20)){
 const item=el('li');let label=labels[row.target]||row.target;
 if(type==='category')label=data.sections.find(s=>s.id===row.target)?.name||'หมวดที่ถูกลบ';
 if(type==='image'){const section=data.sections.find(s=>s.images?.some(i=>i.src===row.target));const image=section?.images.find(i=>i.src===row.target);label=image?(section.name+' · '+(image.caption||'รูป '+(section.images.indexOf(image)+1))):'รูปที่ถูกลบ';if(image)item.append(photo(row.target,label))}
 item.append(el('span',label),el('strong',Number(row.count).toLocaleString()+' ครั้ง'+(['source','device'].includes(type)?' ('+Math.round(row.count/total*100)+'%)':'')));list.append(item)
 }content.append(list)
 }
 }
 for(const [kind,label] of [['contact','การติดต่อร้าน'],['interest','หมวดที่ได้รับความสนใจ'],['source','แหล่งที่มาของลูกค้า'],['device','อุปกรณ์ที่ใช้']]){const b=btn(label,()=>draw(kind));b.dataset.kind=kind;tabs.append(b)}draw('contact')
}
function dashboardPanel(){
 let insightDays=30;
 const area=el('div');area.className='panel';panel.append(area);
 area.append(el('p','กำลังโหลดข้อมูลสถิติผู้เข้าชม…'));
 async function load(){
  const r=await fetch('/api/analytics?days='+insightDays);if(!r.ok)throw Error('โหลดสถิติผู้เข้าชมไม่สำเร็จ');
  const stats=await r.json();
  area.replaceChildren();
  const banner=el('div');banner.className='dash-total';
  const left=el('div');
  left.append(el('small','ยอดผู้เข้าชมเว็บไซต์สะสมทั้งหมด (เริ่มต้น '+stats.base.toLocaleString('en-US')+' + บันทึกใหม่ '+stats.recordedTotal.toLocaleString('en-US')+')'),el('strong',stats.total.toLocaleString('en-US')+' ครั้ง'));
  const reloadBtn=btn('รีเฟรชข้อมูล',()=>load().catch(err=>{$('msg').textContent=err.message}));
  banner.append(left,reloadBtn);area.append(banner);

  const grid=el('div');grid.className='dash-grid';
  const cards=[
   ['รายวัน (วันนี้ vs เมื่อวาน)',stats.compare.daily,'เมื่อวาน'],
   ['รายสัปดาห์ (7 วันล่าสุด vs ก่อนหน้า)',stats.compare.weekly,'7 วันก่อน'],
   ['รายเดือน (เดือนนี้ vs เดือนที่แล้ว)',stats.compare.monthly,'เดือนก่อน'],
   ['รายปี (ปีนี้ vs ปีที่แล้ว)',stats.compare.yearly,'ปีก่อน']
  ];
  for(const [title,c,prevLabel] of cards){
   const card=el('div');card.className='dash-card';
   card.append(el('h3',title));
   const num=el('div',c.current.toLocaleString('en-US'));num.className='dash-num';
   const sub=el('div',prevLabel+': '+c.previous.toLocaleString('en-US')+' ครั้ง');sub.className='dash-sub';
   const sign=c.diff>0?'+':'';
   const badge=el('span',sign+c.diff.toLocaleString('en-US')+' ('+sign+c.pct+'%)');
   badge.className='dash-badge '+(c.diff>0?'up':c.diff<0?'down':'flat');
   card.append(num,sub,badge);grid.append(card)
  }
  area.append(grid);

  const tabs=el('div');tabs.className='dash-tabs';
  const chartBox=el('div');
  const periods=[['daily','รายวัน (14 วันล่าสุด)'],['weekly','รายสัปดาห์ (8 สัปดาห์)'],['monthly','รายเดือน (12 เดือน)'],['yearly','รายปี']];
  let active='daily';
  const tabBtns=new Map();
  function drawPeriod(key){
   active=key;
   for(const [k,b] of tabBtns)b.setAttribute('aria-pressed',String(k===key));
   const rows=stats.series[key]||[];
   const max=Math.max(1,...rows.map(x=>x.views));
   chartBox.replaceChildren();
   const chart=el('div');chart.className='dash-chart';
   for(const item of rows){
    const col=el('div');col.className='dash-bar-col';
    const val=el('span',item.views.toLocaleString('en-US'));val.className='dash-bar-val';
    const bar=el('div');bar.className='dash-bar';bar.style.height=Math.max(4,Math.round((item.views/max)*135))+'px';bar.title=item.key+': '+item.views+' ครั้ง';
    const lbl=el('span',item.label);lbl.className='dash-bar-lbl';
    col.append(val,bar,lbl);chart.append(col)
   }
   chartBox.append(chart);

  }
  for(const [k,lbl] of periods){
   const b=btn(lbl,()=>drawPeriod(k));tabBtns.set(k,b);tabs.append(b)
  }
  area.append(tabs,chartBox);
  drawPeriod(active);
  renderInsights(area,stats.insights,days=>{insightDays=days;load().catch(err=>{$('msg').textContent=err.message})})
 }
 load().catch(err=>area.replaceChildren(el('p',err.message)))
}
function contrastInk(hex){
 const n=parseInt(hex.slice(1),16);
 const y=((n>>16)&255)*299+((n>>8)&255)*587+(n&255)*114;
 return y>=150000?'#111820':'#ffffff'
}
function themePanel(){
 const cur={...themePresets[0],...(data.theme||{})};
 const form=el('form');form.className='panel';panel.append(form);
 form.append(el('p','เปลี่ยนฟอนต์ภาษาไทยและธีมสีของเว็บไซต์ทั้งหมดพร้อมกัน ทั้งหน้าแรก เมนู แกลเลอรี และส่วนท้าย'));

 const fontSel=field(form,'เลือกฟอนต์ภาษาไทยทั้งเว็บไซต์','',thaiFonts.map(f=>f[1]));
 thaiFonts.forEach(([val],i)=>{fontSel.options[i].value=val});
 fontSel.value=thaiFonts.some(f=>f[0]===cur.font)?cur.font:'IBM Plex Sans Thai';

 form.append(el('h3','เลือกธีมสีแนะนำ (8 ชุดสี)'));
 const presetGrid=el('div');presetGrid.className='theme-presets';form.append(presetGrid);
 let selectedPreset=cur.preset||'sage';
 const presetBtns=new Map();

 const colorGrid=el('div');colorGrid.className='theme-color-grid';form.append(el('h3','ปรับแต่งสีเพิ่มเติม (ถ้าต้องการ)'),colorGrid);
 const colorInputs={};
 for(const [key,label] of [['bg','สีพื้นหลังหลัก'],['heroBg','สีพื้นหลังเฮดเดอร์'],['heroEnd','สีไล่เฉดแถบสไลด์'],['surface','สีพื้นหลังการ์ด'],['primary','สีหลัก (ปุ่ม/ไฮไลต์)'],['ink','สีตัวอักษรหลัก'],['border','สีเส้นขอบ']]){
  const wrap=el('label',label),row=el('div');row.className='theme-color-row';
  const picker=el('input');picker.type='color';picker.value=cur[key]||themePresets[0][key];
  const code=el('span',picker.value);
  picker.oninput=()=>{selectedPreset='custom';code.textContent=picker.value;syncPreview()};
  row.append(picker,code);wrap.append(row);colorGrid.append(wrap);
  colorInputs[key]={picker,code}
 }


 form.append(el('h3','ความอ่อน–เข้มของแท็บเมนู'),el('p','เลื่อนไปทางซ้ายเพื่อให้พื้นหลังอ่อนลง หรือทางขวาเพื่อให้เข้มขึ้น โดยไม่เปลี่ยนสีปุ่มอื่น เมนูย่อยใช้สีนี้เมื่อชี้หรือเลือกเมนู'));
 const intensityInputs={};
 for(const [key,title] of [['menuIntensity','เมนูหลักด้านบน'],['submenuIntensity','เมนูย่อยเมื่อชี้หรือเลือก']]){
  const label=el('label',title),range=el('input'),value=el('output');
  range.type='range';range.min='0';range.max='100';range.step='1';range.value=cur[key]??100;range.style.width='100%';
  range.id='theme-'+key;label.htmlFor=range.id;value.htmlFor=range.id;value.textContent=range.value+'%';
  range.oninput=()=>{value.textContent=range.value+'%';syncPreview()};
  label.append(range,value,el('small','  0% อ่อนที่สุด — 100% สีหลักเต็มความเข้ม'));form.append(label);intensityInputs[key]=range;
 }
 const previewTitle=el('h3','ตัวอย่างหน้าเว็บจริง');
 const previewBox=el('div');previewBox.className='theme-preview-box';
 const pNav=el('div');pNav.className='theme-preview-nav';
 const pBrand=el('strong');renderBrandNode(pBrand,brandName()||'Shirt-Uniform');
 const pLinks=el('span','ผลงานของเรา · ผ้าตัดเสื้อ · ติดต่อสอบถาม');pLinks.style.fontSize='.88rem';
 pNav.append(pBrand,pLinks);
 const pMenu=el('span','ผ้าตัดเสื้อ'),pSubmenu=el('span','ผ้าสีพื้น · เมนูย่อยที่เลือก');
 for(const item of [pMenu,pSubmenu]){item.style.cssText='display:inline-block;padding:8px 16px;border-radius:12px;margin:6px;font-size:1rem'}
 pLinks.replaceChildren(pMenu,pSubmenu);
 const pHero=el('div');pHero.className='theme-preview-hero';
 const pEyebrow=el('small',data.hero.eyebrow||'UNIFORM STUDIO');
 const pH3=el('h3',data.hero.title||'เสื้อเชิ้ตทำงานสำหรับทีมคุณ');
 const pDesc=el('p',data.hero.description||'ตัวอย่างการแสดงผลฟอนต์ภาษาไทยและสีธีมของหน้าเว็บทั้งหมด');
 const pBtn=el('span',data.hero.button||'เลือกดูเสื้อเชิ้ต');pBtn.className='theme-preview-btn';
 pHero.append(pEyebrow,pH3,pDesc,pBtn);
 const pCards=el('div');pCards.className='theme-preview-cards';
 for(const title of ['ผลงานของเรา','ผ้าตัดเสื้อ','ติดต่อสอบถาม']){
  const c=el('div');c.className='theme-preview-card';
  c.append(el('strong',title),el('div','ตัวอย่างข้อความเนื้อหาภาษาไทย'));
  pCards.append(c)
 }
 previewBox.append(pNav,pHero,pCards);
 form.append(previewTitle,previewBox);

 function currentDraft(){
  const p=themePresets.find(x=>x.id===selectedPreset);
  const vals=Object.fromEntries(Object.entries(colorInputs).map(([k,o])=>[k,o.picker.value]));
  return {preset:selectedPreset,font:fontSel.value,...vals,...Object.fromEntries(Object.entries(intensityInputs).map(([k,v])=>[k,Number(v.value)])),primaryInk:p?p.primaryInk:contrastInk(vals.primary)}
 }
 function syncPreview(){
  const d=currentDraft();
  loadGoogleFont(d.font);
  for(const [id,b] of presetBtns)b.setAttribute('aria-pressed',String(id===selectedPreset));
  previewBox.style.fontFamily='"'+d.font+'",system-ui,sans-serif';
  previewBox.style.background=d.bg;previewBox.style.color=d.ink;
  pNav.style.background=d.bg;pNav.style.borderColor=d.border;
  for(const [node,key] of [[pMenu,'menuIntensity'],[pSubmenu,'submenuIntensity']]){const c=menuTabColors(d,key);node.style.background=c.bg;node.style.color=c.ink}
  pHero.style.background='linear-gradient(180deg,'+d.heroBg+','+d.heroEnd+')';
  pBtn.style.background=d.primary;pBtn.style.color=d.primaryInk;
  pCards.style.background=d.bg;
  for(const c of pCards.children){c.style.background=d.surface;c.style.borderColor=d.border}
 }
 for(const p of themePresets){
  const card=btn('',()=>{
   selectedPreset=p.id;
   for(const [k,o] of Object.entries(colorInputs)){o.picker.value=p[k];o.code.textContent=p[k]}
   syncPreview()
  });
  card.className='theme-card';
  const sw=el('div');sw.className='theme-swatches';
  for(const c of [p.bg,p.heroBg,p.primary,p.ink]){const dot=el('i');dot.style.background=c;sw.append(dot)}
  card.append(sw,el('strong',p.name));
  presetBtns.set(p.id,card);presetGrid.append(card)
 }
 fontSel.onchange=syncPreview;
 syncPreview();

 const actionRow=el('div');actionRow.className='mobile-form-actions';
 const save=el('button','บันทึกธีมและฟอนต์');
 const reset=btn('คืนค่าธีมเริ่มต้น',()=>{
  const def=themePresets[0];selectedPreset=def.id;fontSel.value='IBM Plex Sans Thai';
  for(const input of Object.values(intensityInputs)){input.value=100;input.nextElementSibling.textContent='100%'}
  for(const [k,o] of Object.entries(colorInputs)){o.picker.value=def[k];o.code.textContent=def[k]}
  syncPreview()
 });
 reset.className='secondary-btn';
 actionRow.append(save,reset);form.append(actionRow);

 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{await mutate('theme',currentDraft(),'theme')}
  catch(err){$('msg').textContent=err.message;save.disabled=false}
 }
}
function securityPanel(){
 const wrap=el('section');wrap.className='panel';panel.append(wrap);
 const bar=el('div');bar.className='sec-bar';
 const tabs=el('div');tabs.className='dash-tabs';
 let activeDays=7,typeFilter='all',searchText='',lastData=null;
 const reloadBtn=btn('รีเฟรชข้อมูล',()=>load(activeDays));
 bar.append(tabs,reloadBtn);
 const body=el('div');body.className='sec-body';
 wrap.append(bar,body);
 const typeInfo={
  login_failed:{label:'รหัสผ่านผิด',cls:'warn'},
  login_locked:{label:'ล็อกรหัสผิดซ้ำ (429)',cls:'danger'},
  inquiry_rate_limited:{label:'สแปมฟอร์ม (429)',cls:'danger'},
  unauthorized_admin:{label:'เข้าหลังบ้านไม่มีสิทธิ์',cls:'warn'},
  forbidden_origin:{label:'ส่งคำขอข้ามโดเมน',cls:'danger'},
  google_auth_denied:{label:'Google Auth ถูกปฏิเสธ',cls:'warn'}
 };
 function card(title,value,sub){
  const c=el('div');c.className='dash-card';c.append(el('h3',title));
  const n=el('div',value);n.className='dash-num';c.append(n);
  if(sub){const s=el('div',sub);s.className='dash-sub';c.append(s)}
  return c
 }
 function renderReport(){
  if(!lastData)return;
  body.replaceChildren();
  const cf=lastData.cloudflare||{};
  const cfHead=el('div');cfHead.className='sec-section-head';
  cfHead.append(el('h3','สถานะจาก Cloudflare Edge'));
  const cfBadge=el('span',cf.configured&&!cf.error?'เชื่อมต่อแล้ว':cf.configured?'เชื่อมต่อมีปัญหา':'โหมดบันทึกบนเว็บตัวเอง (ไม่ได้เชื่อม Cloudflare API)');
  cfBadge.className='dash-badge '+(cf.configured&&!cf.error?'up':'flat');
  cfHead.append(cfBadge);body.append(cfHead);
  if(cf.configured&&!cf.error){
   const cfGrid=el('div');cfGrid.className='dash-grid';
   const cachePct=cf.requests?Math.round((cf.cached/cf.requests)*100):0;
   cfGrid.append(
    card('คำขอทั้งหมด (Cloudflare)',Number(cf.requests||0).toLocaleString('en-US'),'ย้อนหลัง '+lastData.days+' วัน'),
    card('แคชที่ Cloudflare รับแทน',Number(cf.cached||0).toLocaleString('en-US'),cachePct+'% ของทราฟฟิกทั้งหมด'),
    card('ภัยคุกคามที่บล็อก (Threats)',Number(cf.threats||0).toLocaleString('en-US'),'สกัดที่หน้าด่านก่อนถึงเว็บ'),
    card('ยอดเปิดหน้า (Page Views)',Number(cf.pageViews||0).toLocaleString('en-US'),'รวมทุกประเทศ')
   );
   body.append(cfGrid);
   if(cf.topCountries?.length){
    const cList=el('div');cList.className='sec-chips';
    for(const c of cf.topCountries){
     const chip=el('span',c.country+': '+Number(c.requests).toLocaleString('en-US')+(c.threats?' (บล็อก '+c.threats+')':''));
     chip.className='sec-chip';cList.append(chip);
    }
    body.append(cList)
   }
  }else{
   const note=el('div');note.className='sec-cf-note';
   const miss=cf.missing?.length?' (ระบบยังไม่พบค่า: '+cf.missing.join(', ')+')':'';
   note.append(el('p',cf.error?('Cloudflare API: '+cf.error):'ระบบ Security Log บนเว็บของเรากำลังบันทึกเหตุการณ์อัตโนมัติ (เช่น เดารหัสผ่านผิด, สแปมฟอร์ม, ยิงเข้าหลังบ้าน, คำขอข้ามโดเมน) ดูได้ทันทีโดยไม่ต้องเข้า Cloudflare'+miss));
   const details=el('details');
   const sum=el('summary','วิธีเชื่อมต่อสถิติจาก Cloudflare API มาแสดงเพิ่ม (ตัวเลือกเสริม)');
   const steps=el('p','1) สร้าง API Token ใน Cloudflare (สิทธิ์ Zone → Analytics → Read)  2) เพิ่ม Secret ชื่อ CF_API_TOKEN และตัวแปร CF_ZONE_ID ใน Cloudflare Worker Settings → Variables and Secrets');
   details.append(sum,steps);note.append(details);body.append(note);
  }
  const evHead=el('div');evHead.className='sec-section-head';
  evHead.append(el('h3','บันทึกเหตุการณ์ความปลอดภัยบนเว็บ (ย้อนหลัง '+lastData.days+' วัน)'));
  body.append(evHead);
  const s=lastData.summary||{};
  const grid=el('div');grid.className='dash-grid';
  grid.append(
   card('เหตุการณ์ทั้งหมด',Number(s.total||0).toLocaleString('en-US'),'บันทึกเก็บสูงสุด 500 รายการล่าสุด'),
   card('บล็อกสแปม / รัวรหัส (429)',Number(s.rateLimited||0).toLocaleString('en-US'),'เกินโควตาที่ระบบป้องกัน'),
   card('รหัสผ่านผิด (401)',Number(s.authFailed||0).toLocaleString('en-US'),'พยายามเข้าสู่ระบบบัญชีร้าน'),
   card('ไม่มีสิทธิ์ / ข้ามโดเมน',Number(s.unauthorized||0).toLocaleString('en-US'),'ยิง API หลังบ้านหรือ Origin ปลอม')
  );
  body.append(grid);
  if(lastData.topIps?.length||lastData.topPaths?.length){
   const split=el('div');split.className='sec-split';
   const ipBox=el('div');ipBox.className='dash-card';ipBox.append(el('h3','IP ที่พบเหตุการณ์บ่อยสุด'));
   if(lastData.topIps?.length){
    for(const item of lastData.topIps){
     const row=el('div');row.className='sec-kv';
     row.append(el('code',item.ip+(item.country?' ('+item.country+')':'')),el('strong',item.count+' ครั้ง'));
     ipBox.append(row)
    }
   }else ipBox.append(el('p','ยังไม่พบ IP ผิดปกติ'));
   const pathBox=el('div');pathBox.className='dash-card';pathBox.append(el('h3','เส้นทาง (Path) ที่ถูกเรียกบ่อยสุด'));
   if(lastData.topPaths?.length){
    for(const item of lastData.topPaths){
     const row=el('div');row.className='sec-kv';
     row.append(el('code',item.path),el('strong',item.count+' ครั้ง'));
     pathBox.append(row)
    }
   }else pathBox.append(el('p','ยังไม่มีรายการ'));
   split.append(ipBox,pathBox);body.append(split);
  }
  const filterRow=el('div');filterRow.className='sec-filter-row';
  const sel=el('select');
  for(const [k,v] of [['all','ทุกประเภท'],['rate','สแปม / รัวรหัส (429)'],['auth','รหัสผ่านผิด (401)'],['unauth','ไม่มีสิทธิ์ / ข้ามโดเมน']]){const o=el('option',v);o.value=k;sel.append(o)}
  sel.value=typeFilter;sel.onchange=()=>{typeFilter=sel.value;renderEventsTable()};
  const search=el('input');search.type='search';search.placeholder='ค้นหา IP, Path หรือรายละเอียด…';search.value=searchText;
  search.oninput=()=>{searchText=search.value.trim().toLowerCase();renderEventsTable()};
  filterRow.append(sel,search);body.append(filterRow);
  const tableWrap=el('div');tableWrap.className='user-table-wrap';
  const table=el('table');table.className='dash-table user-table';
  const thead=el('thead'),hr=el('tr');for(const h of ['เวลา','ประเภท','สถานะ','เส้นทาง','IP / ประเทศ','รายละเอียด'])hr.append(el('th',h));thead.append(hr);
  const tbody=el('tbody');table.append(thead,tbody);tableWrap.append(table);body.append(tableWrap);
  function renderEventsTable(){
   tbody.replaceChildren();
   const rows=(lastData.events||[]).filter(ev=>{
    if(typeFilter==='rate'&&!['login_locked','inquiry_rate_limited'].includes(ev.type))return false;
    if(typeFilter==='auth'&&ev.type!=='login_failed')return false;
    if(typeFilter==='unauth'&&!['unauthorized_admin','forbidden_origin','google_auth_denied'].includes(ev.type))return false;
    if(searchText){const hay=[ev.ip,ev.country,ev.path,ev.detail,ev.type].filter(Boolean).join(' ').toLowerCase();if(!hay.includes(searchText))return false}
    return true
   });
   if(!rows.length){const tr=el('tr'),td=el('td','ยังไม่พบเหตุการณ์ความปลอดภัยในช่วงเวลานี้ — ระบบปกติ');td.colSpan=6;tr.append(td);tbody.append(tr);return}
   for(const ev of rows){
    const tr=el('tr'),info=typeInfo[ev.type]||{label:ev.type,cls:'warn'};
    tr.append(el('td',new Date(ev.time).toLocaleString('th-TH',{dateStyle:'short',timeStyle:'medium'})));
    const tTd=el('td'),badge=el('span',info.label);badge.className='sec-badge '+info.cls;tTd.append(badge);tr.append(tTd);
    tr.append(el('td',String(ev.status||'-')));
    const pTd=el('td');pTd.append(el('code',ev.method+' '+ev.path));tr.append(pTd);
    tr.append(el('td',(ev.ip||'ไม่ทราบ IP')+(ev.country?' · '+ev.country:'')));
    tr.append(el('td',ev.detail||'—'));
    tbody.append(tr)
   }
  }
  renderEventsTable()
 }
 async function load(days){
  activeDays=days;
  tabs.replaceChildren();
  for(const [d,label] of [[1,'24 ชั่วโมง'],[7,'7 วัน'],[30,'30 วัน']]){
   const b=btn(label,()=>load(d));b.setAttribute('aria-pressed',d===activeDays);tabs.append(b)
  }
  body.replaceChildren(el('p','กำลังโหลดข้อมูลความปลอดภัย…'));
  try{
   const r=await fetch('/api/security?days='+activeDays,{cache:'no-store'});
   if(!r.ok)throw Error(await r.text()||'โหลดข้อมูลความปลอดภัยไม่สำเร็จ');
   lastData=await r.json();renderReport()
  }catch(err){body.replaceChildren(el('p',err.message))}
 }
 load(7)
}
const adminGroups=[
 ['ภาพรวม',[['dashboard','สรุปยอดผู้เข้าชม']]],
 ['งานขาย',[['requests','คำขอใบเสนอราคา']]],
 ['คลังรูปตามหมวด',[]],
 ['หน้าร้าน',[['hero','ข้อความหน้าแรก'],['theme','ธีมและฟอนต์เว็บไซต์'],['desktop','การแสดงผลบนเว็บ'],['mobile','การแสดงผลบนมือถือ'],['footer','ส่วนท้ายเว็บไซต์'],['seo','SEO และการค้นหา'],['slides','สไลด์หน้าแรก'],['menus','เมนูและเนื้อหา']]],
 ['ดูแลระบบ',[['users','ผู้ใช้งาน'],['trash','ถังขยะ'],['history','ประวัติการแก้ไข'],['security','Security']]]
];
function renderNavigation(){
 $('adminNav').replaceChildren();
 for(const [group,items] of adminGroups){
  const section=el('section');section.append(el('h2',group));
  for(const [key,label] of items){const link=el('a',label);link.href='#'+key;link.dataset.mode=key;section.append(link)}
  if(group==='คลังรูปตามหมวด'){
   for(const root of data.sections.filter(s=>!s.parentId)){
    for(const item of [root,...data.sections.filter(s=>s.parentId===root.id)]){
     const link=el('a',item.name);link.dataset.mode='menu-'+item.id;link.href='#'+link.dataset.mode;
     if(item.parentId)link.style.paddingInlineStart='2.25rem';
     section.append(link)
    }
   }
  }
  $('adminNav').append(section)
 }

}
let disposeSlideEditor;
function admin(mode='menus'){
 if(!data||!isAdmin)return;
 disposeSlideEditor?.();disposeSlideEditor=null;
 if(['collection','product','photo','category','remove'].includes(mode))mode='menus';
 if(workspace){
  renderNavigation();
  const links=Array.from($('adminNav').querySelectorAll('a'));
  const active=links.find(a=>a.dataset.mode===mode)||links[0];mode=active.dataset.mode;
  for(const a of links){if(a===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  openPanel(active.textContent);document.title=[active.textContent,brandName()].filter(Boolean).join(' · ');
  if(location.hash!=='#'+mode)history.replaceState(null,'','#'+mode)
  if(mode.startsWith('menu-')){selectedMenuId=mode.slice(5);return menuPanel(true)}
 }else{openPanel('จัดการร้าน');const tabs=el('div');tabs.className='filters';for(const [k,v] of [['dashboard','สรุปยอดผู้เข้าชม'],['requests','คำขอใบเสนอราคา'],['hero','ข้อความหน้าแรก'],['theme','ธีมและฟอนต์เว็บไซต์'],['desktop','การแสดงผลบนเว็บ'],['mobile','การแสดงผลบนมือถือ'],['footer','ส่วนท้ายเว็บไซต์'],['seo','SEO และการค้นหา'],['slides','สไลด์หน้าแรก'],['trash','ถังขยะ'],['menus','เมนูหน้าเว็บ'],['users','ผู้ใช้งาน'],['history','ประวัติการแก้ไข'],['security','Security']]){const b=btn(v,()=>admin(k));b.setAttribute('aria-pressed',k===mode);tabs.append(b)}panel.append(tabs);}if(mode==='dashboard')return dashboardPanel();if(mode==='security')return securityPanel();if(mode==='theme')return themePanel();if(mode==='seo')return seoPanel();if(mode==='footer')return footerPanel();if(mode==='hero')return heroPanel();if(mode==='desktop')return desktopPanel();if(mode==='mobile')return mobilePanel();if(mode==='menus')return menuPanel();if(['users','history','trash','requests'].includes(mode)){const area=el('section');area.className='panel';panel.append(area);loadManagement(mode,area).catch(err=>area.replaceChildren(el('p',err.message)));return}if(mode==='remove')return removalPanel();if(mode==='slides')return slidePanel();const f=el('form');f.className='panel';panel.append(f);let payload;
if(mode==='category'){const name=field(f,'ชื่อหมวดหมู่','text');name.maxLength=80;payload=()=>({name:name.value})}
if(mode==='product'){const name=field(f,'ชื่อรุ่นเสื้อ','text'),category=field(f,'หมวดหมู่','',data.categories),price=priceField(f),file=fileField(f);name.maxLength=80;payload=async()=>({name:name.value,category:category.value,price:price.value===''?null:price.valueAsNumber,image:await readFile(file)})}
if(mode==='photo'){const item=field(f,'เพิ่มรูปให้สินค้า','',data.products.map(p=>p.name));const file=fileField(f);payload=async()=>({id:data.products[item.selectedIndex].id,image:await readFile(file)})}
const save=el('button','บันทึก');f.append(save);f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await postChange(mode,await payload());await refresh();admin(mode);$('msg').textContent='บันทึกแล้ว'}catch(err){$('msg').textContent=err.message}finally{save.disabled=false}}}
let disposeHero;
let disposeStrip;
function renderHero(){
 disposeStrip?.();
 if($('homeStrip'))disposeStrip=mountHomeStrip($('homeStrip'),data.strip);
 const gallery=document.querySelector('.hero .arc-gallery');if(!gallery)return;
 disposeHero?.();gallery.closest('.hero').classList.toggle('no-slides',!data.slides.length);
 disposeHero=mountGallery(gallery,data.slides,'ภาพตัวอย่างเสื้อเชิ้ต')
}
let galleryRequest=0;
function showGalleryImage(src,name,detail='',thumbnail,track=true){
 if(track)trackInsight('image',src);
 const request=++galleryRequest;
 let viewer=$('galleryViewer');
 if(!viewer){
  viewer=el('dialog');viewer.id='galleryViewer';viewer.setAttribute('aria-label','ภาพขยาย');
  const close=btn('×',()=>viewer.close());close.className='viewer-close';close.setAttribute('aria-label','ปิด');
  const status=el('div');status.setAttribute('role','status');
  const actions=el('div');actions.className='viewer-actions';
  const saveBtn=btn('บันทึกรูปภาพ',async()=>{
   const currentSrc=viewer.dataset.src;if(!currentSrc)return;
   const ext=(currentSrc.split('?')[0].match(/\.(jpe?g|png|webp)$/i)?.[0]||'.jpg').toLowerCase();
   const base=(viewer.dataset.name||'shirt-uniform-photo').replace(/[\\/:*?"<>|]+/g,'-').trim()||'shirt-uniform-photo';
   const filename=base.toLowerCase().endsWith(ext)?base:base+ext;
   saveBtn.disabled=true;saveBtn.textContent='กำลังบันทึก…';
   try{
    const res=await fetch(currentSrc);if(!res.ok)throw Error();
    const blob=await res.blob(),url=URL.createObjectURL(blob);
    const a=el('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),4000)
   }catch{
    const a=el('a');a.href=currentSrc;a.download=filename;a.target='_blank';a.rel='noopener noreferrer';document.body.append(a);a.click();a.remove()
   }finally{saveBtn.disabled=false;saveBtn.textContent='บันทึกรูปภาพ'}
  });
  saveBtn.className='viewer-save';actions.append(saveBtn);
  viewer.append(close,el('img'),status,actions);document.body.append(viewer);
  viewer.addEventListener('close',()=>{galleryRequest++;document.dispatchEvent(new CustomEvent('gallery-preview-close',{detail:viewer.returnGallery}));viewer.returnGallery=null});
  viewer.addEventListener('click',event=>{
   if(event.target!==viewer)return;
   const box=viewer.getBoundingClientRect();
   if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)viewer.close()
  })
 }
 viewer.dataset.src=src;viewer.dataset.name=name||'';
 const image=thumbnail?.cloneNode(false)||el('img');
 image.removeAttribute('class');image.removeAttribute('style');image.loading='eager';image.alt=name;
 if(!thumbnail)image.src=previewUrl(src);
 viewer.querySelector('img').replaceWith(image);
 const status=viewer.querySelector('[role=status]');status.textContent='กำลังโหลดภาพขนาดเต็ม…';
 viewer.querySelector('p')?.remove();
 if(typeof detail==='string'&&detail.trim())viewer.insertBefore(el('p',detail),viewer.querySelector('.viewer-actions'));
 if(!viewer.open){viewer.returnGallery=thumbnail?.closest('.arc-gallery')||document.activeElement?.closest('.arc-gallery')||null;viewer.showModal();}document.dispatchEvent(new Event('gallery-preview-open'));
 const full=new Image();full.alt=name;
 full.onload=()=>{if(request===galleryRequest&&viewer.open){image.replaceWith(full);status.textContent=''}};
 full.onerror=()=>{if(request===galleryRequest&&viewer.open)status.textContent='โหลดภาพขนาดเต็มไม่สำเร็จ'};
 full.src=src
}
function mountGallery(gallery,items,label){
 const straight=gallery.classList.contains('collection-slider');
 const baseW=data.slideSizes?.width??280,baseH=data.slideSizes?.height??210,aspect=baseH/baseW;
 const fit=data.slideSizes?.fit==='contain'?'contain':'cover';
 gallery.dataset.fit=fit;
 const mobileSlide=!straight&&matchMedia('(max-width:760px)').matches&&data.mobile?.slideHome;
 const scale=(mobileSlide||data.slideSizes[straight?'galleries':'home'])/100;gallery.style.setProperty('--slide-scale',scale);
 gallery.replaceChildren();gallery.hidden=!items.length;if(!items.length)return ()=>{};
 const track=el('div');track.className='arc-track';gallery.append(track);
 gallery.setAttribute('aria-label',label+' — '+items.map(i=>i.name).join(', '));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),listeners=new AbortController(),options={signal:listeners.signal};
 let frame=0,lastTime=0,offset=0,width=0,spacing=0,half=0,visible=false,ignoreRestoredPause=false;
 function paint(){
  const center=Math.floor(track.children.length/2);
  for(let i=0;i<track.children.length;i++){
   const node=track.children[i],slot=i-center;
   const step=slot+Math.floor(offset);
   const x=(slot-offset%1)*spacing,ratio=x/half;
   const item=items[(step%items.length+items.length)%items.length];
   const src=previewUrl(item.image);if(node.getAttribute('src')!==src)node.src=src;
   if(node.dataset.itemIndex!==String((step%items.length+items.length)%items.length))node.dataset.itemIndex=String((step%items.length+items.length)%items.length);
   if(node.alt!==item.name)node.alt=item.name;
   node.style.transform=straight?'translateX('+x+'px)':'translate3d('+(x-width/2)+'px,'+(ratio*ratio*width*.34)+'px,0) rotate('+(ratio*15)+'deg)'
  }
 }
 function animate(now){
  if(!visible||document.hidden||modal.open||reduced.matches||(!ignoreRestoredPause&&!$('galleryViewer')?.open&&gallery.matches(':hover, :focus-within'))||items.length<2)return;
  if(lastTime)offset=(offset+Math.min(now-lastTime,80)*.00009)%items.length;
  lastTime=now;paint();frame=requestAnimationFrame(animate)
 }
 function resume(){cancelAnimationFrame(frame);lastTime=0;frame=requestAnimationFrame(animate)}
 function resize(){
  if(!visible)return;half=gallery.clientWidth/2;if(!half)return;
  const mobile=matchMedia('(max-width:760px)').matches;
  const curScale=((!straight&&mobile&&data.mobile?.slideHome)?data.mobile.slideHome:data.slideSizes[straight?'galleries':'home'])/100;
  gallery.style.setProperty('--slide-scale',curScale);
  let cardH=0;
  if(straight){
   const columns=mobile?2:3,gap=mobile?12:24;
   width=(gallery.clientWidth-gap*(columns-1))/columns*curScale;
   cardH=width*aspect;
   spacing=width+gap;
   gallery.style.setProperty('--gallery-height',Math.round(cardH)+'px');
  }else{
   if(mobile){
    const mobileBaseW=Math.min(baseW*.68,gallery.clientWidth*.62);
    width=Math.min(gallery.clientWidth*.88,mobileBaseW*curScale);
    cardH=Math.min(480,width*aspect);
   }else{
    width=Math.min(gallery.clientWidth*.85,baseW*curScale);
    cardH=Math.min(680,baseH*curScale);
   }
   spacing=width*1.10;
   const extra=Math.min(84,Math.max(40,cardH*.26));
   gallery.style.setProperty('--gallery-height',Math.round(cardH+extra)+'px');
  }
  gallery.style.setProperty('--card-width',Math.round(width)+'px');
  gallery.style.setProperty('--card-height',Math.round(cardH)+'px');
  const slots=items.length===1?1:(straight?2*Math.ceil(gallery.clientWidth/spacing)+3:2*Math.ceil(half/spacing)+5);
  if(track.children.length!==slots){track.replaceChildren();for(let i=0;i<slots;i++){const img=el('img');img.className='arc-card';img.draggable=false;img.decoding='async';img.alt='';track.append(img)}}
  paint();resume()
 }
 gallery.tabIndex=0;
 gallery.addEventListener('click',event=>{
  const image=event.target.closest('img.arc-card');
  if(image){const item=items[image.dataset.itemIndex];showGalleryImage(item.image,image.alt,item.detail,image)}
 },options);
 document.addEventListener('gallery-preview-open',resume,options);
 // Dialog closure restores focus/hover; that restoration must not pause autoplay.
 document.addEventListener('gallery-preview-close',event=>{
  if(event.detail===gallery)ignoreRestoredPause=true;
  resume();
 },options);
 gallery.addEventListener('pointerenter',()=>{ignoreRestoredPause=false},options);
 gallery.addEventListener('focusin',()=>{ignoreRestoredPause=false},options);
 gallery.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' '){
   e.preventDefault();const item=items[Math.floor(offset)%items.length];showGalleryImage(item.image,item.name,item.detail);return
  }
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();offset=(Math.floor(offset)+(e.key==='ArrowRight'?1:-1)+items.length)%items.length;paint()},options);
 gallery.addEventListener('pointerleave',resume,options);gallery.addEventListener('focusout',resume,options);modal.addEventListener('close',resume,options);document.addEventListener('visibilitychange',resume,options);reduced.addEventListener('change',resume,options);
 const size=new ResizeObserver(resize);size.observe(gallery);
 const view=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)resize();else resume()});view.observe(gallery);
 resize();return ()=>{listeners.abort();size.disconnect();view.disconnect();cancelAnimationFrame(frame)}
}
function sendUpload(route,form,report){
 return new Promise((resolve,reject)=>{
  const request=new XMLHttpRequest();
  request.upload.onprogress=event=>report(event.lengthComputable?Math.floor(event.loaded*100/event.total):null);
  request.upload.onload=()=>report(100);
  request.onload=()=>{if(request.status>=200&&request.status<300)resolve(request.responseText);else reject(Error(request.responseText||'อัปโหลดไม่สำเร็จ'))};
  request.onerror=request.onabort=()=>reject(Error('การอัปโหลดขาดการเชื่อมต่อ กรุณาลองอีกครั้ง'));
  request.open('POST','/api/'+route);request.send(form)
 })
}
async function postChange(route,body,meter=fileMeters.get(body.image)){
 let options;
 if(body.image instanceof Blob||body.textQrImage instanceof Blob){
  const {image,textQrImage,...metadata}=body,form=new FormData();
  form.append('metadata',JSON.stringify(metadata));
  if(image instanceof Blob){
   form.append('image',image);
   if(route!=='photo-preview'){try{form.append('preview',await makePreview(image),'preview.webp')}catch{/* Fall back to the original when encoding is unavailable. */}}
  }
  if(textQrImage instanceof Blob)form.append('textQrImage',textQrImage);
  if(meter){const result=await sendUpload(route,form,meter);meter(100,true);return result}
  options={method:'POST',body:form}
 }else options={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};
 const r=await fetch('/api/'+route,options);
 if(!r.ok)throw Error(await r.text())
}
async function mutate(route,body,mode){
 await postChange(route,body);await refresh();admin(mode);$('msg').textContent='บันทึกแล้ว'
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
 let name,category,price,file,detail;
 if(target!=='photo'){
  name=field(form,target==='slide'?'คำบรรยายภาพ':target==='category'?'ชื่อหมวดหมู่':'ชื่อรุ่นเสื้อ','text');
  name.maxLength=80;name.value=label
 }
 if(target==='product'){
  category=field(form,'หมวดหมู่','',['',...data.categories]);category.required=false;
  category.options[0].value='';category.options[0].textContent='ไม่จัดหมวดหมู่';category.value=product.category;
  price=priceField(form);price.value=product.price??''
 }
 if(target==='slide')detail=detailField(form,data.slides.find(s=>s.id===id)?.detail);
 if(target==='slide'||target==='photo'){file=fileField(form);file.required=target==='photo'}
 const save=el('button','บันทึกการแก้ไข');form.append(save,btn('ยกเลิก',()=>admin(mode)));
 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{
   const body={target,id};
   if(detail)body.detail=detail.value;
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
function primarySlidePanel(panel){
 const settings=el('form');settings.className='panel slide-config-box';panel.append(settings);
 settings.append(el('h3','ตั้งค่าแนวภาพและขนาดสไลด์หน้าเว็บ'));
 const curW=data.slideSizes?.width??280,curH=data.slideSizes?.height??210,curFit=data.slideSizes?.fit==='contain'?'contain':'cover';
 const curHome=data.slideSizes?.home??100,curGal=data.slideSizes?.galleries??100;
 function rangeControl(parent,labelText,min,max,initial){
  const label=el('label',labelText);
  const row=el('div');row.className='mobile-range-row';
  const range=el('input');range.type='range';range.min=min;range.max=max;range.step=1;range.value=initial;
  const num=el('input');num.type='number';num.min=min;num.max=max;num.step=1;num.value=initial;num.required=true;
  range.oninput=()=>{num.value=range.value;syncSlidePreview()};
  num.oninput=()=>{if(num.valueAsNumber>=min&&num.valueAsNumber<=max)range.value=num.value;syncSlidePreview()};
  row.append(range,num);label.append(row);parent.append(label);
  return {range,num}
 }
 const presets=[
  {label:'แนวนอน 4:3 (280×210)',w:280,h:210,orient:'landscape'},
  {label:'แนวนอนกว้าง 16:9 (340×190)',w:340,h:190,orient:'landscape'},
  {label:'แนวตั้ง 3:4 (210×280)',w:210,h:280,orient:'portrait'},
  {label:'แนวตั้งยาว 9:16 (190×330)',w:190,h:330,orient:'portrait'},
  {label:'จัตุรัส 1:1 (240×240)',w:240,h:240,orient:'square'}
 ];
 const presetRow=el('div');presetRow.className='slide-preset-row';
 const presetBtns=[];
 for(const p of presets){
  const b=btn(p.label,()=>{
   orientSelect.value=p.orient;
   widthCtrl.range.value=widthCtrl.num.value=String(p.w);
   heightCtrl.range.value=heightCtrl.num.value=String(p.h);
   syncSlidePreview()
  });
  presetBtns.push({p,b});presetRow.append(b)
 }
 settings.append(presetRow);

 const topRow=el('div');topRow.className='slide-dim-grid';settings.append(topRow);
 const orientSelect=field(topRow,'แนวภาพสไลด์','',['แนวนอน (Landscape)','แนวตั้ง (Portrait)','สี่เหลี่ยมจัตุรัส (1:1)']);
 orientSelect.options[0].value='landscape';orientSelect.options[1].value='portrait';orientSelect.options[2].value='square';
 orientSelect.value=data.slideSizes?.orientation||(curW===curH?'square':curW>curH?'landscape':'portrait');
 const fitSelect=field(topRow,'การแสดงภาพในกรอบ','',['เต็มกรอบอัตโนมัติ (Cover)','แสดงครบทั้งภาพไม่ตัดขอบ (Contain)']);
 fitSelect.options[0].value='cover';fitSelect.options[1].value='contain';fitSelect.value=curFit;

 const dimRow=el('div');dimRow.className='slide-dim-grid';settings.append(dimRow);
 const widthCtrl=rangeControl(dimRow,'ความกว้างภาพสไลด์ (px)',120,640,curW);
 const heightCtrl=rangeControl(dimRow,'ความสูงภาพสไลด์ (px)',120,640,curH);

 const scaleRow=el('div');scaleRow.className='slide-dim-grid';settings.append(scaleRow);
 const homeCtrl=rangeControl(scaleRow,'ขยาย/ย่อสไลด์หน้าแรก (%)',40,300,curHome);
 const galCtrl=rangeControl(scaleRow,'ขยาย/ย่อสไลด์ในหมวด (%)',40,300,curGal);

 orientSelect.onchange=()=>{
  const w=widthCtrl.num.valueAsNumber||280,h=heightCtrl.num.valueAsNumber||210;
  if(orientSelect.value==='portrait'&&w>=h){const nw=w===h?210:h,nh=w===h?280:w;widthCtrl.range.value=widthCtrl.num.value=String(nw);heightCtrl.range.value=heightCtrl.num.value=String(nh)}
  else if(orientSelect.value==='landscape'&&w<=h){const nw=w===h?280:h,nh=w===h?210:w;widthCtrl.range.value=widthCtrl.num.value=String(nw);heightCtrl.range.value=heightCtrl.num.value=String(nh)}
  else if(orientSelect.value==='square'){const s=Math.max(120,Math.min(640,Math.round((w+h)/2)));widthCtrl.range.value=widthCtrl.num.value=String(s);heightCtrl.range.value=heightCtrl.num.value=String(s)}
  syncSlidePreview()
 };
 fitSelect.onchange=syncSlidePreview;

 const liveWrap=el('div');liveWrap.className='slide-live-preview';
 const liveBadge=el('span');liveBadge.className='slide-live-badge';
 const liveStrip=el('div');liveStrip.className='slide-live-strip';
 const sampleSlides=(data.slides||[]).slice(0,4);
 for(const sl of sampleSlides){liveStrip.append(photo(sl.image,sl.name))}
 if(!sampleSlides.length)liveStrip.append(el('span','ยังไม่มีภาพสไลด์สำหรับแสดงตัวอย่าง'));
 liveWrap.append(liveBadge,liveStrip);
 settings.append(liveWrap);

 function syncSlidePreview(){
  const w=widthCtrl.num.valueAsNumber||280,h=heightCtrl.num.valueAsNumber||210,sc=(homeCtrl.num.valueAsNumber||100)/100;
  const orient=w===h?'square':w>h?'landscape':'portrait';
  orientSelect.value=orient;
  const orientLabel=orient==='portrait'?'แนวตั้ง':orient==='square'?'สี่เหลี่ยมจัตุรัส':'แนวนอน';
  const effW=Math.round(w*sc),effH=Math.round(h*sc);
  liveBadge.textContent='ตัวอย่าง: '+orientLabel+' · กว้าง '+effW+' × สูง '+effH+' px (ฐาน '+w+'×'+h+' · สเกล '+Math.round(sc*100)+'%)';
  const previewRatio=Math.min(1,220/Math.max(effW,effH,1));
  const pw=Math.max(56,Math.round(effW*previewRatio)),ph=Math.max(56,Math.round(effH*previewRatio));
  for(const img of liveStrip.querySelectorAll('img')){
   img.style.width=pw+'px';img.style.height=ph+'px';img.style.objectFit=fitSelect.value;
  }
  for(const {p,b} of presetBtns)b.setAttribute('aria-pressed',String(p.w===w&&p.h===h));
 }
 syncSlidePreview();

 const actionRow=el('div');actionRow.className='mobile-form-actions';
 const apply=el('button','บันทึกการตั้งค่าสไลด์');
 const resetBtn=btn('คืนค่าเริ่มต้น',()=>{
  orientSelect.value='landscape';
  widthCtrl.range.value=widthCtrl.num.value='280';heightCtrl.range.value=heightCtrl.num.value='210';
  fitSelect.value='cover';
  homeCtrl.range.value=homeCtrl.num.value='100';galCtrl.range.value=galCtrl.num.value='100';
  syncSlidePreview()
 });
 resetBtn.className='secondary-btn';
 actionRow.append(apply,resetBtn);settings.append(actionRow);
 settings.onsubmit=async e=>{
  e.preventDefault();apply.disabled=true;
  const w=widthCtrl.num.valueAsNumber,h=heightCtrl.num.valueAsNumber;
  const orient=w===h?'square':w>h?'landscape':'portrait';
  try{await mutate('slide-sizes',{home:homeCtrl.num.valueAsNumber,galleries:galCtrl.num.valueAsNumber,orientation:orient,width:w,height:h,fit:fitSelect.value},'slides')}
  catch(err){$('msg').textContent=err.message;apply.disabled=false}
 };

 const preview=el('section');preview.className='menu-preview';panel.append(el('hr'),preview);
 preview.append(el('h3','รูปสไลด์หน้าแรก ('+data.slides.length+' รูป)'));
 if(data.slides.length){
  let draft=data.slides.slice(),dragIndex=-1;
  const orderChanged=()=>draft.some((s,i)=>s.id!==data.slides[i].id);
  const bulkBar=el('div');bulkBar.className='bulk-photo-actions';
  const orderGroup=el('div');orderGroup.className='bulk-btn-group';
  const saveOrder=btn('บันทึกลำดับรูป',async()=>{
   saveOrder.disabled=resetOrder.disabled=true;
   try{await mutate('slide-order',{ids:draft.map(s=>s.id)},'slides')}
   catch(err){$('msg').textContent=err.message;saveOrder.disabled=resetOrder.disabled=false}
  });
  saveOrder.className='order-save';
  const resetOrder=btn('คืนลำดับเดิม',()=>{draft=data.slides.slice();drawSlides()});
  resetOrder.className='order-reset';
  saveOrder.hidden=resetOrder.hidden=true;
  orderGroup.append(saveOrder,resetOrder);bulkBar.append(orderGroup);preview.append(bulkBar);
  const grid=el('div');grid.className='menu-preview-grid';preview.append(grid);
  function moveItem(from,to){
   if(from===to||from<0||to<0||from>=draft.length||to>=draft.length)return;
   const [moved]=draft.splice(from,1);draft.splice(to,0,moved);drawSlides()
  }
  function drawSlides(){
   const dirty=orderChanged();saveOrder.hidden=resetOrder.hidden=!dirty;
   grid.replaceChildren();
   draft.forEach((item,index)=>{
    const figure=el('figure');figure.draggable=draft.length>1;
    const orderBar=el('div');orderBar.className='photo-order-bar';
    const badge=el('span',(draft.length>1?'⋮⋮ ':'')+'ลำดับ '+(index+1)+' / '+draft.length);badge.className='photo-order-badge';
    orderBar.append(badge);
    if(draft.length>1){
     const btns=el('div');btns.className='photo-order-btns';
     const toFirst=btn('⏮',()=>moveItem(index,0));toFirst.title='ย้ายไปหน้าสุด';toFirst.disabled=index===0;
     const left=btn('◀',()=>moveItem(index,index-1));left.title='เลื่อนไปทางซ้าย';left.disabled=index===0;
     const posInput=el('input');posInput.type='number';posInput.min=1;posInput.max=draft.length;posInput.value=String(index+1);posInput.setAttribute('aria-label','ระบุลำดับที่ต้องการ');
     posInput.onchange=()=>{const t=Math.max(1,Math.min(draft.length,Number(posInput.value)||1))-1;moveItem(index,t)};
     const right=btn('▶',()=>moveItem(index,index+1));right.title='เลื่อนไปทางขวา';right.disabled=index===draft.length-1;
     const toLast=btn('⏭',()=>moveItem(index,draft.length-1));toLast.title='ย้ายไปท้ายสุด';toLast.disabled=index===draft.length-1;
     btns.append(toFirst,left,posInput,right,toLast);orderBar.append(btns);
     figure.ondragstart=e=>{dragIndex=index;figure.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(index))};
     figure.ondragend=()=>{dragIndex=-1;figure.classList.remove('dragging');for(const f of grid.children)f.classList.remove('drag-over')};
     figure.ondragover=e=>{if(dragIndex<0||dragIndex===index)return;e.preventDefault();e.dataTransfer.dropEffect='move';figure.classList.add('drag-over')};
     figure.ondragleave=()=>figure.classList.remove('drag-over');
     figure.ondrop=e=>{e.preventDefault();figure.classList.remove('drag-over');const from=dragIndex>=0?dragIndex:Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(from))moveItem(from,index)};
    }
    figure.append(orderBar,photo(item.image,item.name));
    const nameLabel=el('label','คำบรรยายภาพ'),nameInput=el('input');nameInput.type='text';nameInput.maxLength=80;nameInput.value=item.name||'';nameLabel.append(nameInput);
    const detailLabel=el('label','คำอธิบายเมื่อเปิดรูป (ถ้ามี)'),detailInput=el('textarea');detailInput.rows=2;detailInput.maxLength=1200;detailInput.value=item.detail||'';detailLabel.append(detailInput);
    const replaceLabel=el('label','เปลี่ยนรูปภาพ (ถ้าต้องการ)'),replaceInput=el('input');replaceInput.type='file';replaceInput.accept='image/jpeg,image/png,image/webp';replaceLabel.append(replaceInput);
    const controls=el('div'),status=el('p');controls.className='photo-actions';status.setAttribute('role','status');
    const saveBtn=btn('บันทึก',async()=>{
     if(!nameInput.value.trim()){status.textContent='กรุณาระบุคำบรรยายภาพ';return}
     saveBtn.disabled=true;status.textContent='กำลังบันทึก…';
     try{
      const body={target:'slide',id:item.id,name:nameInput.value,detail:detailInput.value};
      if(replaceInput.files.length)body.image=readImage(replaceInput.files[0]);
      await mutate('edit',body,'slides')
     }catch(err){status.textContent=err.message;saveBtn.disabled=false}
    });
    const removeBtn=btn('ลบ',()=>{
     const confirmBtn=btn('ยืนยันลบ',async()=>{
      confirmBtn.disabled=cancelBtn.disabled=true;status.textContent='กำลังลบ…';
      try{await mutate('remove',{target:'slide',id:item.id},'slides')}
      catch(err){status.textContent=err.message;confirmBtn.disabled=cancelBtn.disabled=false}
     });
     const cancelBtn=btn('ยกเลิก',()=>controls.replaceChildren(saveBtn,removeBtn,status));
     confirmBtn.className='delete-photo';controls.replaceChildren(confirmBtn,cancelBtn,status)
    });
    removeBtn.className='delete-photo';
    controls.append(saveBtn,removeBtn,status);
    figure.append(nameLabel,detailLabel,replaceLabel,controls);
    grid.append(figure)
   })
  }
  drawSlides()
 }else preview.append(el('p','ยังไม่มีรูปสไลด์หน้าแรก'));

 const form=el('form');form.className='panel';panel.append(el('hr'),form);
 form.append(el('h3','เพิ่มภาพสไลด์หน้าแรก'));
 const name=field(form,'คำบรรยายภาพ (ถ้าอัปหลายรูปจะใช้ชื่อไฟล์หากเว้นว่าง)','text');name.required=false;name.maxLength=80;
 const detail=detailField(form),file=fileField(form);file.multiple=true;
 const status=el('p');status.setAttribute('role','status');
 const save=el('button','เพิ่มภาพสไลด์');form.append(status,save);
 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{
   const files=Array.from(file.files||[]);if(!files.length)throw Error('กรุณาเลือกรูปภาพ');
   for(const [i,f] of files.entries()){
    status.textContent='กำลังอัปโหลด '+(i+1)+' / '+files.length+'…';
    const label=name.value.trim()||(f.name.replace(/\.[^.]+$/,'').slice(0,80)||'ภาพสไลด์ '+(i+1));
    await postChange('slide',{name:files.length>1&&name.value.trim()?label+' ('+(i+1)+')':label,detail:detail.value,image:readImage(f)})
   }
   await refresh();admin('slides');$('msg').textContent='เพิ่มภาพสไลด์แล้ว '+files.length+' รูป'
  }catch(err){$('msg').textContent=err.message;status.textContent='';save.disabled=false}
 };
}
const roles={owner:'เจ้าของร้าน',admin:'แอดมิน',viewer:'ผู้ชม',remove:'ลบสิทธิ์'};
const actions={'strip-image':'อัปโหลดภาพใต้สไลด์หลัก','strip-settings':'แก้ไขชุดภาพใต้สไลด์หลัก',favicon:'แก้ไขแฟวิคอน','section-order':'จัดลำดับเมนู','section-lock':'เปิด–ปิดการแก้ไขเมนู',seo:'แก้ไขการตั้งค่า SEO','empty-trash':'ล้างถังขยะทั้งหมด','remove-section-photos':'ลบรูปทั้งหมดในหัวข้อ','mobile-display':'แก้ไขการแสดงผลบนมือถือ','section-photo-order':'จัดลำดับรูปในหมวด','slide-order':'จัดลำดับสไลด์หน้าแรก',theme:'แก้ไขธีมและฟอนต์เว็บไซต์',footer:'แก้ไขส่วนท้ายเว็บไซต์','photo-detail':'แก้ไขคำอธิบายรูป','slide-sizes':'แก้ไขขนาดรูปสไลด์','remove-section-photo':'ลบรูปในหมวด',hero:'แก้ไขข้อความหน้าแรก',collection:'แก้ไขหัวข้อคอลเลกชัน','section-content':'แก้ไขข้อความเมนู','local-user':'จัดการบัญชีร้าน','request-status':'เปลี่ยนสถานะคำขอ',restore:'กู้คืนจากถังขยะ',section:'เพิ่มเมนูหน้าเว็บ','section-photo':'เพิ่มรูปในเมนู','edit-product':'แก้ไขสินค้า','edit-category':'แก้ไขหมวดหมู่','edit-photo':'เปลี่ยนรูปสินค้า','edit-slide':'แก้ไขสไลด์',user:'จัดการสิทธิ์ผู้ใช้',product:'เพิ่มสินค้า',category:'เพิ่มหมวดหมู่',photo:'เพิ่มรูปสินค้า',slide:'เพิ่มสไลด์','remove-product':'ลบสินค้า','remove-category':'ลบหมวดหมู่','remove-photo':'ลบรูปสินค้า','remove-slide':'ลบสไลด์'};
async function loginHistoryPanel(area){
 area.replaceChildren(el('h3','ประวัติการเข้าสู่ระบบ'));
 area.append(el('p','วันเวลาแสดงตามประเทศไทย (Asia/Bangkok) • เริ่มเก็บหลังเผยแพร่ฟังก์ชันนี้ • ความพยายามที่ล้มเหลวอาจไม่ใช่เจ้าของชื่อบัญชีจริง • IP อาจเป็นเครือข่ายร่วม ไม่ยืนยันตัวบุคคล'));
 const wrap=el('div');wrap.className='user-table-wrap';const table=el('table');table.className='dash-table user-table';const head=el('thead'),tr=el('tr');for(const label of ['วัน / เวลา','บัญชี','สิทธิ์','ช่องทาง','ผลลัพธ์','IP','รายละเอียด'])tr.append(el('th',label));head.append(tr);const body=el('tbody');table.append(head,body);wrap.append(table);area.append(wrap);
 let cursor=null;const status=el('p');status.setAttribute('role','status');const more=btn('โหลดเพิ่มเติม',load);area.append(status,more);
 const outcomes={success:'สำเร็จ',failed:'ไม่สำเร็จ',blocked:'ถูกจำกัดการลอง'};const reasons={invalid_credentials:'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง',rate_limit:'ลองเข้าสู่ระบบถี่เกินกำหนด',google_verification_failed:'ตรวจสอบ Google ไม่ผ่าน / ยกเลิก'};
 async function load(){more.disabled=true;try{const r=await fetch('/api/login-history'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{cache:'no-store'});if(!r.ok)throw Error(await r.text());const page=await r.json();for(const row of page.rows){const line=el('tr');for(const value of [new Date(row.time).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'medium'}),row.account||'ไม่ทราบบัญชี',{owner:'เจ้าของร้าน',admin:'แอดมิน',viewer:'ผู้ชม'}[row.role]||'—',row.provider==='google'?'Google':'Local',outcomes[row.result]||row.result,row.ip||'ไม่ได้รับ IP',reasons[row.reason]||'—'])line.append(el('td',value));body.append(line)}cursor=page.cursor;more.hidden=!cursor;status.textContent=body.children.length?'แสดง '+body.children.length+' รายการ (ใหม่ไปเก่า)':'ยังไม่มีประวัติการเข้าสู่ระบบ'}catch(error){status.textContent=error.message}finally{more.disabled=false}}
 await load();
}
function renderQuoteRequests(rows,area){
 if(!rows.length){area.append(el('p','ยังไม่มีคำขอใบเสนอราคา'));return}
 const formatTime=new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
 for(const row of rows){
  const entry=el('details'),summary=el('summary'),reference=row.id.slice(0,8);
  let done=row.done===true;
  const updateSummary=()=>{summary.textContent=row.org+' · '+reference+' · '+(done?'ดำเนินการแล้ว':'รอดำเนินการ')};
  updateSummary();entry.className='request-detail';
  const submitted=new Date(row.time);
  entry.append(summary,el('div',row.items),el('div','จำนวนรวม '+row.quantity+' ตัว'),el('div','ติดต่อกลับ '+row.contact));
  if(Number.isFinite(submitted.getTime()))entry.append(el('div',formatTime.format(submitted)+' (เวลาไทย)'));
  const label=el('label','ดำเนินการแล้ว'),check=el('input'),feedback=el('div');
  check.type='checkbox';check.checked=done;label.prepend(check);feedback.setAttribute('role','status');
  check.onchange=async()=>{
   const next=check.checked;check.disabled=true;feedback.textContent='';
   try{await postChange('request-status',{id:row.id,done:next});done=next;updateSummary();feedback.textContent='บันทึกแล้ว'}
   catch{check.checked=done;feedback.textContent='บันทึกสถานะไม่สำเร็จ กรุณาลองอีกครั้ง'}
   finally{check.disabled=false}
  };
  entry.append(label,feedback);area.append(entry,el('hr'))
 }
}
async function loadManagement(mode,area,inside=false){
 if(mode==='users'&&!inside){
 const tabs=el('div');tabs.className='filters';const content=el('div');area.append(tabs,content);
 const select=async key=>{for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.key===key));const pane=el('div');content.replaceChildren(pane);try{if(key==='history')await loginHistoryPanel(pane);else await loadManagement('users',pane,true)}catch(error){pane.replaceChildren(el('p',error.message))}};
 for(const [key,label] of [['accounts','จัดการบัญชี'],['history','ประวัติการเข้าสู่ระบบ']]){const b=btn(label,()=>select(key));b.dataset.key=key;tabs.append(b)}await select('accounts');return
 }

 const r=await fetch('/api/'+mode,{cache:'no-store'});if(!r.ok)throw Error(await r.text());const rows=await r.json();
 if(mode==='requests')return renderQuoteRequests(rows,area);
 if(mode==='trash'){
  if(!rows.length)area.append(el('p','ถังขยะว่าง'));
  if(rows.length){
   const controls=el('div'),clear=btn('ล้างถังขยะทั้งหมด',()=>{
    const confirm=btn('ยืนยันลบถาวร',async()=>{
     confirm.disabled=cancel.disabled=true;
     try{await mutate('empty-trash',{confirm:true,keys:rows.map(row=>row.key)},'trash')}catch(error){$('msg').textContent=error.message;confirm.disabled=cancel.disabled=false}
    }),cancel=btn('ยกเลิก',()=>controls.replaceChildren(clear));
    controls.replaceChildren(el('p','ลบถาวร '+rows.length+' รายการในถังขยะ? เมื่อยืนยันแล้วจะกู้คืนไม่ได้'),confirm,cancel);cancel.focus()
   });
   controls.append(clear);area.append(controls)
  }
  for(const item of rows){const line=el('article');line.append(el('strong',item.label),el('div','กู้คืนได้ถึง '+new Date(item.expires).toLocaleString('th-TH')),btn('กู้คืน',async()=>{try{await mutate('restore',{key:item.key},'trash')}catch(err){$('msg').textContent=err.message}}));area.append(line,el('hr'))}return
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
 const fmtDate=t=>t?new Date(t).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}):'—';
 const roleName={owner:'เจ้าของร้าน',admin:'แอดมิน',viewer:'ผู้ชม'};
 const allUsers=[...rows.map(u=>({name:u.email,type:'Google',role:'owner'})),...locals.map(u=>({name:u.username,type:'บัญชีร้าน',role:u.role,createdAt:u.createdAt,updatedAt:u.updatedAt,local:u}))];
 const counts={owner:0,admin:0,viewer:0};for(const u of allUsers)counts[u.role]=(counts[u.role]||0)+1;
 const summary=el('div');summary.className='dash-grid';
 for(const [label,num] of [['ผู้ใช้งานทั้งหมด',allUsers.length],['เจ้าของร้าน',counts.owner],['แอดมิน',counts.admin],['ผู้ชม',counts.viewer]]){const c=el('div');c.className='dash-card';c.append(el('h3',label));const n=el('div',num.toLocaleString('en-US')+' คน');n.className='dash-num';c.append(n);summary.append(c)}
 area.append(el('h3','รายชื่อผู้ใช้งานในระบบ'),summary);
 const tableWrap=el('div');tableWrap.className='user-table-wrap';
 const table=el('table');table.className='dash-table user-table';
 const thead=el('thead'),hr=el('tr');for(const h of ['#','ชื่อผู้ใช้ / อีเมล','ประเภทบัญชี','สิทธิ์','วันที่สร้าง','แก้ไขล่าสุด',''])hr.append(el('th',h));thead.append(hr);
 const tbody=el('tbody');
 allUsers.forEach((u,i)=>{
  const tr=el('tr');tr.append(el('td',String(i+1)),el('td',u.name),el('td',u.type));
  const roleTd=el('td'),badge=el('span',roleName[u.role]||u.role);badge.className='role-badge role-'+u.role;roleTd.append(badge);tr.append(roleTd);
  tr.append(el('td',u.type==='Google'?'—':fmtDate(u.createdAt)),el('td',u.type==='Google'?'—':fmtDate(u.updatedAt)));
  const act=el('td');if(u.local)act.append(btn('แก้ไข',()=>{choose.selectedIndex=locals.indexOf(u.local)+1;choose.onchange();lf.scrollIntoView({behavior:'smooth',block:'start'});password.focus()}));tr.append(act);
  tbody.append(tr)
 });
 if(!allUsers.length){const tr=el('tr'),td=el('td','ยังไม่มีผู้ใช้งานในระบบ');td.colSpan=7;tr.append(td);tbody.append(tr)}
 table.append(thead,tbody);tableWrap.append(table);area.append(tableWrap,el('hr'));
 const lf=el('form');lf.className='panel';area.append(el('h3','บัญชีร้าน (Local)'),lf);
 const choose=field(lf,'บัญชี','',['สร้างบัญชีใหม่',...locals.map(a=>a.username)]),username=field(lf,'ชื่อผู้ใช้','text'),password=field(lf,'รหัสผ่าน (อย่างน้อย 12 ตัวอักษร)','password'),lrSelect=field(lf,'สิทธิ์','',['ผู้ชม','แอดมิน']);
 password.autocomplete='new-password';password.minLength=12;password.maxLength=128;username.maxLength=40;
 choose.onchange=()=>{const user=locals[choose.selectedIndex-1];username.value=user?.username||'';username.readOnly=!!user;password.value='';password.required=!user;password.placeholder=user?'เว้นว่างเพื่อใช้รหัสเดิม':'';lrSelect.selectedIndex=user?.role==='admin'?1:0};
 lf.append(el('button','บันทึกบัญชีร้าน'));lf.onsubmit=async e=>{e.preventDefault();try{await mutate('local-user',{create:choose.selectedIndex===0,username:username.value,password:password.value,role:lrSelect.selectedIndex?'admin':'viewer'},'users')}catch(err){$('msg').textContent=err.message}};
 if(!rows.length)area.append(el('p','ยังไม่ได้กำหนดบัญชี Google เจ้าของร้าน'));
}
async function initialize(){
 if($('quote'))$('quote').onclick=()=>quote();
 if($('seoQuoteBtn'))$('seoQuoteBtn').onclick=()=>quote();
 if(!adminLayout){const initial=$('initialCatalog');if(initial){data=JSON.parse(initial.textContent);render();renderHero();renderSections();trackVisit()}else await refresh();return}
 const [,session]=await Promise.all([refresh(),fetch('/api/session',{cache:'no-store'}).then(r=>r.json())]);
 isAdmin=session.admin===true;if(!isAdmin){location.replace('/login');return}
 if(session.local){const logout=btn('ออกจากบัญชีร้าน',async()=>{await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});location.assign('/')});(document.getElementById('accountActions')||$('manage').parentNode).append(logout)}
 if(workspace){window.addEventListener('hashchange',()=>admin(location.hash.slice(1)||'menus'));admin(location.hash.slice(1)||'menus')}
 else{$('manage').hidden=false;$('manage').onclick=()=>admin();admin()}
}
initialize().catch(err=>($('loadStatus')||$('msg')).textContent=err.message);
