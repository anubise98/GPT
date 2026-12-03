const next=['/admin','/manage','/admin/classic'].includes(location.pathname.replace(/\/$/,''))?location.pathname:'/admin';
const goNext=()=>{if(location.pathname===next&&!location.search)location.reload();else location.replace(next)};
fetch('/api/session',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(s=>{if(s?.admin)goNext()}).catch(()=>{});
if(new URLSearchParams(location.search).has('error'))document.querySelector('[role=status]').textContent='เข้าสู่ระบบ Google ไม่สำเร็จ กรุณาเลือกบัญชีเจ้าของร้านและลองอีกครั้ง';
fetch('/api/auth-options',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(config=>{
 document.getElementById('google').hidden=!config.google;
 document.getElementById('googleNote').textContent=config.google?'สำหรับบัญชี Google เจ้าของร้านที่ได้รับอนุญาต':'Google ยังไม่พร้อมใช้งาน กรุณาตั้งค่าการเชื่อมต่อก่อน';
}).catch(()=>{document.getElementById('googleNote').textContent='ตรวจสอบ Google ไม่สำเร็จ กรุณาลองใหม่ภายหลัง'});
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;
 try{
  const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});
  if(!r.ok)throw Error(await r.text());
  const session=await(await fetch('/api/session',{cache:'no-store'})).json();
  if(!session.admin)throw Error('บัญชีนี้ไม่มีสิทธิ์จัดการร้าน');
  goNext();
 }catch(err){document.querySelector('[role=status]').textContent=err.message}finally{b.disabled=false}
};