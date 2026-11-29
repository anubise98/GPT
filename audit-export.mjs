let library;
function loadExcel(){
 if(!library)library=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='/vendor/exceljs.min.js';
  script.onload=()=>resolve(window.ExcelJS);script.onerror=()=>{library=null;script.remove();reject(Error('โหลดเครื่องมือ Excel ไม่สำเร็จ'))};
  document.head.append(script)
 });
 return library
}
export function auditWorkbook(Excel,entries,actions){
 const book=new Excel.Workbook();
 const sheet=book.addWorksheet('ประวัติการแก้ไข',{views:[{state:'frozen',ySplit:1}]});
 sheet.columns=[
  ['วันที่ (เวลาไทย)',19],['เวลา (UTC+7)',18],['ผู้ใช้งาน',32],['IP',40],
  ['การกระทำ',26],['รายละเอียดการแก้ไข',65],['รหัสรายการ',42],['รหัสผู้ใช้งาน',40]
 ].map(([header,width])=>({header,width}));
 sheet.getColumn(1).numFmt='dd/mm/yyyy';sheet.getColumn(2).numFmt='hh:mm:ss';
 const header=sheet.getRow(1);header.height=28;
 header.eachCell(cell=>{cell.font={bold:true,color:{argb:'FFFFFFFF'}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF193E49'}};cell.alignment={vertical:'middle'}});
 for(const e of entries){
  const ms=Date.parse(e.time);
  const localSerial=Number.isFinite(ms)?25569+(ms+7*3600000)/86400000:null;
  const day=localSerial===null?null:Math.floor(localSerial);
  const row=sheet.addRow([day,day===null?null:localSerial-day,e.actor||null,e.ip||null,actions[e.action]||e.action||null,e.target||null,e.recordId==null?null:String(e.recordId),e.actorId||null]);
  row.getCell(6).alignment={vertical:'top',wrapText:true}
 }
 sheet.autoFilter={from:'A1',to:{row:sheet.rowCount,column:8}};
 return book
}
export async function exportAudit(actions){
 const [Excel,response]=await Promise.all([loadExcel(),fetch('/api/history',{cache:'no-store'})]);
 if(!response.ok)throw Error(await response.text());
 const book=auditWorkbook(Excel,await response.json(),actions),bytes=await book.xlsx.writeBuffer();
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const link=document.createElement('a');link.href=url;link.download='Formwork-history-'+new Date(Date.now()+7*3600000).toISOString().slice(0,10)+'.xlsx';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
