// pdfmake and the bundled Sarabun font run locally in the browser.
function inquiryPdf(row){
 const wrap=text=>String(text).split('\n').map(line=>{
  const lines=[];let current='';
  for(const {segment} of new Intl.Segmenter('th',{granularity:'word'}).segment(line)){
   if(current.length+segment.length>62&&current.trim()){lines.push(current.trimEnd());current=''}
   current+=segment;
   while(current.length>64){const chunk=Array.from(new Intl.Segmenter('th').segment(current),s=>s.segment).slice(0,48).join('');lines.push(chunk);current=current.slice(chunk.length)}
  }
  lines.push(current);return lines.join('\n')
 }).join('\n');
 const field=(label,value)=>[{text:label,color:'#53646a',fontSize:10,margin:[0,16,0,3]},{text:wrap(value),fontSize:13}];
 return {pageSize:'A4',pageMargins:[45,52,45,48],defaultStyle:{font:'Sarabun',fontSize:12,color:'#183442'},content:[
 {text:'Formwork.',fontSize:25},{text:'คำขอใบเสนอราคา',fontSize:22,margin:[0,20,0,8]},
 {text:'เลขอ้างอิง '+row.id.slice(0,8)+'     '+new Date(row.time).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})},
 ...field('ผู้ติดต่อ / องค์กร',row.org),...field('ช่องทางติดต่อกลับ',row.contact),...field('รายการที่ลูกค้าต้องการ',row.items),...field('จำนวนรวม',row.quantity+' ตัว'),...field('สถานะ',row.done?'ดำเนินการแล้ว':'รอดำเนินการ')],footer:(page,total)=>({text:page+' / '+total,alignment:'right',margin:[0,0,45,0],fontSize:9})}
}
let pdfReady;
async function downloadInquiry(row){
 if(!pdfReady)pdfReady=(async()=>{
  await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/vendor/pdfmake.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)});
  const r=await fetch('/vendor/Sarabun-Regular.ttf');if(!r.ok)throw Error('โหลดฟอนต์ PDF ไม่สำเร็จ');
  const bytes=new Uint8Array(await r.arrayBuffer());let text='';for(const b of bytes)text+=String.fromCharCode(b);
  pdfMake.addVirtualFileSystem({'Sarabun.ttf':btoa(text)});pdfMake.addFonts({Sarabun:{normal:'Sarabun.ttf',bold:'Sarabun.ttf',italics:'Sarabun.ttf',bolditalics:'Sarabun.ttf'}})
 })().catch(e=>{pdfReady=null;throw e});
 await pdfReady;pdfMake.createPdf(inquiryPdf(row)).download('Formwork-'+row.id.slice(0,8)+'.pdf')
}
