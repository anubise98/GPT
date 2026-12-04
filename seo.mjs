export const defaultSeo={enabled:false,title:'',description:'',siteName:'',siteUrl:'',shareImage:'',shareImageAlt:'',verification:'',allowIndexing:true};
const seoEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function validateSeo(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('ข้อมูล SEO ไม่ถูกต้อง');
 const result={};
 for(const [key,max] of Object.entries({title:120,description:320,siteName:100,siteUrl:300,shareImage:1500,shareImageAlt:200,verification:200})){
  if(typeof input[key]!=='string'||input[key].length>max)throw Error('ตรวจสอบความยาวข้อมูล SEO: '+key);
  result[key]=input[key].trim();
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
export function seoHead(config,fallback,requestUrl){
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
 return {title,head};
}
export function seoDiscovery(path,config){
 const seo={...defaultSeo,...config},ready=seo.enabled&&seo.allowIndexing&&seo.siteUrl;
 if(path==='/robots.txt')return new Response('User-agent: *\nAllow: /\nDisallow: /api/\n'+(ready?'Sitemap: '+seo.siteUrl+'/sitemap.xml\n':''),{headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}});
 if(!ready)return new Response('ยังไม่เปิด sitemap: เปิดใช้ SEO อนุญาตการค้นหา และระบุโดเมนหลักก่อน',{status:404,headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}});
 return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+seoEscape(seo.siteUrl+'/')+'</loc></url></urlset>',{headers:{'Content-Type':'application/xml;charset=utf-8','Cache-Control':'no-store'}});
}
