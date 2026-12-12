export const defaultFaqItems=[
 {q:'รับตัดเสื้อเชิ้ตยูนิฟอร์มขั้นต่ำกี่ตัว?',a:'สามารถสอบถามจำนวนและรายละเอียดการสั่งผลิตได้ทันที ทีมงานพร้อมให้คำแนะนำตามงบประมาณและจำนวนพนักงานขององค์กร'},
 {q:'มีเนื้อผ้าตัดเสื้อเชิ้ตอะไรให้เลือกบ้าง?',a:'มีผ้าให้เลือกหลากหลาย ทั้งผ้าสีพื้น ผ้าลายริ้ว ผ้าลายสก๊อต และผ้าเกรดพรีเมี่ยม สวมใส่สบาย ระบายอากาศดี รีดง่าย เหมาะสำหรับงานออฟฟิศและองค์กร'},
 {q:'สามารถปักหรือสกรีนโลโก้องค์กรลงบนเสื้อได้ไหม?',a:'รองรับทั้งงานปักโลโก้และงานเสื้อเชิ้ตพิมพ์ลายตามแบบของบริษัท เพียงส่งไฟล์โลโก้หรือตัวอย่างแบบให้ทีมงานช่วยประเมินราคา'},
 {q:'ขั้นตอนและระยะเวลาในการสั่งผลิตใช้เวลากี่วัน?',a:'หลังจากเลือกแบบผ้า ส่งโลโก้ และยืนยันใบเสนอราคาพร้อมขนาดไซส์แล้ว ทีมงานจะแจ้งกำหนดส่งมอบที่ชัดเจนและจัดส่งให้ทั่วประเทศ'},
 {q:'ต้องการขอใบเสนอราคาหรือออกเอกสารสำหรับองค์กรทำอย่างไร?',a:'สามารถกดปุ่มขอใบเสนอราคาบนหน้าเว็บ หรือแอด LINE Official เพื่อแจ้งจำนวน แบบผ้า และรายละเอียดองค์กรได้ตลอดเวลา'}
];
export const defaultTrustItems=[
 {title:'งานตัดเย็บประณีต',desc:'ทรงสวย ใส่สบาย ทนทานทุกการใช้งาน'},
 {title:'ผ้าให้เลือกกว่า 300 ลาย',desc:'ผ้าสีพื้น ลายริ้ว ลายสก๊อต เกรดพรีเมี่ยม'},
 {title:'รองรับงานองค์กรครบวงจร',desc:'รับปัก-พิมพ์ลายโลโก้ พร้อมใบเสนอราคา'},
 {title:'จัดส่งทั่วประเทศ',desc:'ให้คำปรึกษาเรื่องผ้าและไซส์ก่อนผลิต'}
];
export const defaultProcessSteps=[
 {title:'เลือกแบบเสื้อและเนื้อผ้า',desc:'เลือกจากคลังผลงาน ผ้าสีพื้น ผ้าลายริ้ว ผ้าลายสก๊อต หรือผ้าเกรดพรีเมี่ยม'},
 {title:'ส่งโลโก้และจำนวนไซส์',desc:'แจ้งจำนวนเสื้อ ตารางไซส์ และตำแหน่งปักหรือพิมพ์ลายที่ต้องการ'},
 {title:'ยืนยันใบเสนอราคา',desc:'รับใบเสนอราคาที่ชัดเจนและสรุปรายละเอียดก่อนเริ่มงานผลิต'},
 {title:'ผลิตและจัดส่งทั่วประเทศ',desc:'ตัดเย็บประณีต ตรวจสอบคุณภาพทุกตัว พร้อมจัดส่งตรงเวลา'}
];
export const defaultSeo={enabled:false,title:'',description:'',siteName:'',siteUrl:'',shareImage:'',shareImageAlt:'',verification:'',allowIndexing:true,phone:'',address:'',openingHours:'',sameAs:'',faq:[],showTrust:true,showGuide:true,trust:[],process:[]};
const seoEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function validateSeo(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('ข้อมูล SEO ไม่ถูกต้อง');
 const result={};
 for(const [key,max] of Object.entries({title:120,description:320,siteName:100,siteUrl:300,shareImage:1500,shareImageAlt:200,verification:200})){
  if(typeof input[key]!=='string'||input[key].length>max)throw Error('ตรวจสอบความยาวข้อมูล SEO: '+key);
  result[key]=input[key].trim();
 }
 for(const [key,max] of Object.entries({phone:40,address:240,openingHours:120,sameAs:800})){
  const val=input[key]===undefined?'':input[key];
  if(typeof val!=='string'||val.length>max)throw Error('ตรวจสอบความยาวข้อมูล SEO: '+key);
  result[key]=val.trim();
 }
 if(result.sameAs){
  const lines=result.sameAs.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.length>8)throw Error('ลิงก์โซเชียลใส่ได้ไม่เกิน 8 ลิงก์');
  for(const line of lines){
   let u;try{u=new URL(line)}catch{throw Error('ลิงก์โซเชียลต้องเป็น URL HTTPS ที่ถูกต้อง')}
   if(u.protocol!=='https:'||u.username||u.password)throw Error('ลิงก์โซเชียลต้องใช้ HTTPS และไม่มีข้อมูลล็อกอิน');
  }
  result.sameAs=lines.join('\n');
 }
 const rawFaq=input.faq===undefined?[]:input.faq;
 if(!Array.isArray(rawFaq)||rawFaq.length>15)throw Error('คำถามที่พบบ่อยใส่ได้ไม่เกิน 15 ข้อ');
 result.faq=[];
 for(const item of rawFaq){
  if(!item||typeof item!=='object')throw Error('รูปแบบคำถามที่พบบ่อยไม่ถูกต้อง');
  const q=typeof item.q==='string'?item.q.trim():'',a=typeof item.a==='string'?item.a.trim():'';
  if(!q&&!a)continue;
  if(!q||!a||q.length>200||a.length>800)throw Error('คำถามและคำตอบ FAQ ต้องกรอกให้ครบและไม่ยาวเกินกำหนด');
  result.faq.push({q,a});
 }
 for(const [key,maxItems,label] of [['trust',6,'จุดเด่นบริการ'],['process',6,'ขั้นตอนสั่งตัด']]){
  const rawList=input[key]===undefined?[]:input[key];
  if(!Array.isArray(rawList)||rawList.length>maxItems)throw Error(label+'ใส่ได้ไม่เกิน '+maxItems+' ข้อ');
  result[key]=[];
  for(const item of rawList){
   if(!item||typeof item!=='object')throw Error('รูปแบบ'+label+'ไม่ถูกต้อง');
   const title=typeof item.title==='string'?item.title.trim():'',desc=typeof item.desc==='string'?item.desc.trim():'';
   if(!title&&!desc)continue;
   if(!title||title.length>120||desc.length>260)throw Error('ตรวจสอบข้อความ'+label);
   result[key].push({title,desc});
  }
 }
 for(const key of ['enabled','allowIndexing']){if(typeof input[key]!=='boolean')throw Error('ตรวจสอบสถานะ SEO');result[key]=input[key]}
 for(const key of ['showTrust','showGuide']){const v=input[key]===undefined?true:input[key];if(typeof v!=='boolean')throw Error('ตรวจสอบสถานะการแสดงผล');result[key]=v}
 if(result.siteUrl){
  let u;try{u=new URL(result.siteUrl)}catch{throw Error('โดเมนหลักต้องเป็น URL แบบ https://example.com')}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.pathname!=='/'||!u.hostname.includes('.'))throw Error('กรอกเฉพาะโดเมน HTTPS ไม่ใส่ชื่อหน้า พอร์ต หรือพารามิเตอร์');
  result.siteUrl=u.origin;
 }
 if(result.shareImage&&!/^\/(?:media\/[\w-]+\.(?:jpeg|png|webp)|assets\/[0-3]\.jpg)$/.test(result.shareImage)){
  let u;try{u=new URL(result.shareImage)}catch{throw Error('รูปแชร์ต้องเป็น URL HTTPS หรือรูปจากคลังของร้าน')}
  if(u.protocol!=='https:'||u.username||u.password)throw Error('รูปแชร์ต้องใช้ HTTPS และไม่มีข้อมูลล็อกอิน');
 }
 if(result.verification&&!/^[a-zA-Z0-9_-]+$/.test(result.verification))throw Error('ใส่เฉพาะรหัสยืนยัน Google ไม่ต้องใส่แท็ก HTML');
 return result;
}
export function activeFaqItems(config){
 const custom=Array.isArray(config?.faq)?config.faq.filter(x=>x&&x.q&&x.a):[];
 return custom.length?custom:defaultFaqItems;
}
export function renderFaqHtml(config){
 return activeFaqItems(config).map((item,i)=>'<details'+(i===0?' open':'')+'><summary>'+seoEscape(item.q)+'</summary><p>'+seoEscape(item.a)+'</p></details>').join('');
}
const trustSvgs=[
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>',
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>',
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>'
];
export function renderTrustHtml(config){
 if(config?.showTrust===false)return '';
 const items=(Array.isArray(config?.trust)&&config.trust.length?config.trust:defaultTrustItems).filter(x=>x&&x.title);
 if(!items.length)return '';
 return '<section class="trust-strip" aria-label="จุดเด่นบริการ"><div class="wrap trust-grid">'+items.map((it,i)=>'<div class="trust-item"><i class="trust-icon" aria-hidden="true">'+trustSvgs[i%trustSvgs.length]+'</i><div class="trust-copy"><strong>'+seoEscape(it.title)+'</strong>'+(it.desc?'<span>'+seoEscape(it.desc)+'</span>':'')+'</div></div>').join('')+'</div></section>';
}
export function renderProcessHtml(config){
 const items=(Array.isArray(config?.process)&&config.process.length?config.process:defaultProcessSteps).filter(x=>x&&x.title);
 return items.map((it,i)=>'<li><b class="process-num">'+(i+1)+'</b><div class="process-copy"><strong>'+seoEscape(it.title)+'</strong>'+(it.desc?'<span>'+seoEscape(it.desc)+'</span>':'')+'</div></li>').join('');
}
export function renderGuideHtml(config,sections=[]){
 if(config?.showGuide===false)return '';
 const contact=s=>s.anchor==='contact'||s.id==='order-contact'||s.name?.includes('ติดต่อ');
 const choices=sections.filter(s=>s.extras?.lineUrl||s.extras?.lineId);
 const line=(choices.find(contact)||choices[0])?.extras;
 const href=line?.lineUrl||(line?.lineId?'https://line.me/R/ti/p/'+encodeURIComponent(line.lineId):'');
 const destination=href?'href="'+seoEscape(href)+'" target="_blank" rel="noopener noreferrer"':'href="#contact"';
 return '<section class="seo-guide" id="order-guide" aria-label="ขั้นตอนการสั่งตัดและคำถามที่พบบ่อย"><div class="wrap seo-guide-grid"><div class="seo-card"><h2>ขั้นตอนสั่งตัดเสื้อเชิ้ตยูนิฟอร์ม</h2><p class="seo-sub">บริการครบจบในที่เดียว สำหรับองค์กร บริษัท และทีมงาน</p><ol class="process-steps">'+renderProcessHtml(config)+'</ol><div class="seo-cta-row"><button type="button" id="seoQuoteBtn">ขอใบเสนอราคาทันที</button><a class="btn secondary" '+destination+'>ติดต่อสอบถาม / แอด LINE</a></div></div><div class="seo-card"><h2>คำถามที่พบบ่อย (FAQ)</h2><p class="seo-sub">ข้อมูลเบื้องต้นก่อนสั่งทำเสื้อเชิ้ตพนักงานและชุดยูนิฟอร์ม</p><div class="faq-list">'+renderFaqHtml(config)+'</div></div></div></section>';
}
export function seoHead(config,fallback,requestUrl,sections=[]){
 const seo={...defaultSeo,...config};
 if(!seo.enabled)return {title:fallback.title,head:''};
 const title=seo.title||fallback.title,description=seo.description||fallback.description||'';
 const origin=seo.siteUrl||new URL(requestUrl).origin,url=origin+'/';
 const meta=(name,value,property=false)=>value?'<meta '+(property?'property':'name')+'="'+name+'" content="'+seoEscape(value)+'">':'';
 let head=meta('description',description)+meta('robots',seo.allowIndexing?'index, follow, max-image-preview:large':'noindex, follow');
 if(seo.siteUrl)head+='<link rel="canonical" href="'+seoEscape(url)+'">';
 head+=meta('og:type','website',true)+meta('og:locale','th_TH',true)+meta('og:site_name',seo.siteName||fallback.brand,true)+meta('og:title',title,true)+meta('og:description',description,true);
 if(seo.siteUrl)head+=meta('og:url',url,true);
 const image=seo.shareImage?new URL(seo.shareImage,origin).href:'';
 head+=meta('og:image',image,true)+meta('og:image:alt',image?seo.shareImageAlt:'',true)+meta('twitter:card',image?'summary_large_image':'summary')+meta('twitter:title',title)+meta('twitter:description',description)+meta('twitter:image',image)+meta('twitter:image:alt',image?seo.shareImageAlt:'')+meta('google-site-verification',seo.verification);
 const brandName=seo.siteName||fallback.brand||title;
 const sameAs=(seo.sameAs||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const catalogItems=(sections||[]).filter(s=>s&&s.name&&s.layout!=='text').slice(0,20).map(s=>({'@type':'OfferCatalog',name:s.name}));
 const org={
  '@type':['ClothingStore','Organization'],name:brandName,url,
  ...(description?{description}:{}),
  ...(image?{logo:image,image}:{}),
  ...(seo.phone?{telephone:seo.phone}:{}),
  ...(seo.address?{address:{'@type':'PostalAddress',streetAddress:seo.address,addressCountry:'TH'}}:{}),
  ...(seo.openingHours?{openingHours:seo.openingHours}:{}),
  ...(sameAs.length?{sameAs}:{}),
  ...(catalogItems.length?{hasOfferCatalog:{'@type':'OfferCatalog',name:'หมวดหมู่สินค้าและเนื้อผ้า '+brandName,itemListElement:catalogItems}}:{})
 };
 const site={'@type':'WebSite',name:brandName,url,inLanguage:'th'};
 const faq={'@type':'FAQPage',mainEntity:activeFaqItems(seo).map(item=>({'@type':'Question',name:item.q,acceptedAnswer:{'@type':'Answer',text:item.a}}))};
 const ld=JSON.stringify({'@context':'https://schema.org','@graph':[org,site,faq]}).replace(/</g,'\\u003c');
 head+='<script type="application/ld+json">'+ld+'</script>';
 return {title,head};
}
export function seoDiscovery(path,config){
 const seo={...defaultSeo,...config},ready=seo.enabled&&seo.allowIndexing&&seo.siteUrl;
 if(path==='/robots.txt')return new Response('User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /manage\nDisallow: /login\n'+(ready?'Sitemap: '+seo.siteUrl+'/sitemap.xml\n':''),{headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}});
 if(!ready)return new Response('ยังไม่เปิด sitemap: เปิดใช้ SEO อนุญาตการค้นหา และระบุโดเมนหลักก่อน',{status:404,headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}});
 const lastmod=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+seoEscape(seo.siteUrl+'/')+'</loc><lastmod>'+lastmod+'</lastmod></url></urlset>',{headers:{'Content-Type':'application/xml;charset=utf-8','Cache-Control':'no-store'}});
}
