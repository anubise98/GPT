export const defaultFaqItems=[
 {q:'รับตัดเสื้อเชิ้ตยูนิฟอร์มขั้นต่ำกี่ตัว?',a:'สามารถสอบถามจำนวนและรายละเอียดการสั่งผลิตได้ทันที ทีมงานพร้อมให้คำแนะนำตามงบประมาณและจำนวนพนักงานขององค์กร'},
 {q:'มีเนื้อผ้าตัดเสื้อเชิ้ตอะไรให้เลือกบ้าง?',a:'มีผ้าให้เลือกหลากหลาย ทั้งผ้าสีพื้น ผ้าลายริ้ว ผ้าลายสก๊อต และผ้าเกรดพรีเมี่ยม สวมใส่สบาย ระบายอากาศดี รีดง่าย เหมาะสำหรับงานออฟฟิศและองค์กร'},
 {q:'สามารถปักหรือสกรีนโลโก้องค์กรลงบนเสื้อได้ไหม?',a:'รองรับทั้งงานปักโลโก้และงานเสื้อเชิ้ตพิมพ์ลายตามแบบของบริษัท เพียงส่งไฟล์โลโก้หรือตัวอย่างแบบให้ทีมงานช่วยประเมินราคา'},
 {q:'ขั้นตอนและระยะเวลาในการสั่งผลิตใช้เวลากี่วัน?',a:'หลังจากเลือกแบบผ้า ส่งโลโก้ และยืนยันใบเสนอราคาพร้อมขนาดไซส์แล้ว ทีมงานจะแจ้งกำหนดส่งมอบที่ชัดเจนและจัดส่งให้ทั่วประเทศ'},
 {q:'ต้องการขอใบเสนอราคาหรือออกเอกสารสำหรับองค์กรทำอย่างไร?',a:'สามารถกดปุ่มขอใบเสนอราคาบนหน้าเว็บ หรือแอด LINE Official เพื่อแจ้งจำนวน แบบผ้า และรายละเอียดองค์กรได้ตลอดเวลา'}
];
export const defaultSeo={enabled:false,title:'',description:'',siteName:'',siteUrl:'',shareImage:'',shareImageAlt:'',verification:'',allowIndexing:true,phone:'',address:'',openingHours:'',sameAs:'',faq:[]};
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
 for(const key of ['enabled','allowIndexing']){if(typeof input[key]!=='boolean')throw Error('ตรวจสอบสถานะ SEO');result[key]=input[key]}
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
