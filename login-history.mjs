export async function writeLoginHistory(bucket,{provider,account='',role='',result,ip,reason=''}){
 const text=(v,max)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,'').slice(0,max):'';
 const time=new Date().toISOString();
 const entry={time,provider,account:text(account,254),role,result,ip:text(ip,64)||null,reason};
 const key='login-history/'+String(9999999999999-Date.parse(time)).padStart(13,'0')+'-'+crypto.randomUUID();
 await bucket.put(key,JSON.stringify(entry));
}
export async function readLoginHistory(bucket,cursor){
 if(cursor&&(cursor.length>180||!/^login-history\/[0-9]+-[a-f0-9-]+$/.test(cursor)))throw Error('Invalid cursor');
 const page=await bucket.list({prefix:'login-history/',limit:50,...(cursor?{cursor}:{})});
 const rows=await Promise.all(page.objects.map(async o=>{const value=await bucket.get(o.key);return value?value.json():null}));
 return {rows:rows.filter(Boolean),cursor:page.truncated?page.cursor:null};
}
