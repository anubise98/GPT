import {writeLoginHistory} from './login-history.mjs';
const sessionSeconds=8*3600;
const bytesHex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
const sessionToken=req=>(req.headers.get('cookie')||'').match(/(?:^|;\s*)fw_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const digest=async value=>bytesHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
async function passwordHash(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 return bytesHex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:100000,hash:'SHA-256'},key,256))
}
const readObject=async (bucket,key)=>{const o=await bucket.get(key);return o?o.json():null};
const validUsername=username=>typeof username==='string'&&/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username);
export async function localIdentity(req,bucket,googleOwner){
 const token=sessionToken(req);if(!token)return null;
 const session=await readObject(bucket,'sessions/'+await digest(token));
 if(!session||session.expiry<=Date.now())return null;
 if(session.provider==='google'){
  if(!googleOwner||session.email!==googleOwner.trim().toLowerCase())return null;
  return {username:session.email,role:'owner',userId:'google:'+session.sub,provider:'google',email:session.email}
 }
 const account=await readObject(bucket,'accounts/'+session.username);
 if(!account||account.version!==session.version)return null;
 return {username:account.username,role:account.role,userId:'local:'+account.username}
}
export async function writeAccount(bucket,data){
 const username=String(data.username||'').trim().toLowerCase();
 if(!validUsername(username)||!['admin','viewer'].includes(data.role))return 'ตรวจสอบชื่อผู้ใช้ (3–40 ตัว ใช้ a-z, 0-9, จุด, ขีด) และสิทธิ์';
 const key='accounts/'+username,prior=await readObject(bucket,key);
 if(data.create===true&&prior)return 'มีชื่อผู้ใช้นี้แล้ว';
 if(data.create!==true&&!prior)return 'ไม่พบผู้ใช้';
 const pw=data.password;if((!prior||pw)&& (typeof pw!=='string'||pw.length<12||pw.length>128))return 'รหัสผ่านต้องมีความยาว 12–128 ตัวอักษร';
 const salt=pw?crypto.randomUUID():prior.salt;
 const hash=pw?await passwordHash(pw,salt):prior.hash;
 const result=await bucket.put(key,JSON.stringify({username,role:data.role,version:crypto.randomUUID(),salt,hash,createdAt:prior?.createdAt||(prior?null:Date.now()),updatedAt:Date.now()}),!prior?{onlyIf:{etagDoesNotMatch:'*'}}:undefined);
 if(result===null)return 'มีชื่อผู้ใช้นี้แล้ว';
 return ''
}
export async function localLogin(req,bucket,data,ip){
 const username=String(data.username||'').trim().toLowerCase(),password=data.password;
 const audit=(result,role='',reason='')=>writeLoginHistory(bucket,{provider:'local',account:validUsername(username)?username:'',role,result,ip,reason});
 const deny=async()=>{await audit('failed','','invalid_credentials');return new Response('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',{status:401})};
 if(!validUsername(username)||typeof password!=='string'||password.length>128)return deny();
 const key='limits/'+await digest((ip||'unknown')+'/'+username);
 const now=Date.now(),limit=await readObject(bucket,key);
 if(limit&&limit.until>now&&limit.count>=8){await audit('blocked','','rate_limit');return new Response('ลองอีกครั้งภายหลัง',{status:429})}
 const acc=await readObject(bucket,'accounts/'+username);
 const hash=await passwordHash(password,acc?.salt||'unregistered-account');
 if(!acc||hash!==acc.hash){await bucket.put(key,JSON.stringify({count:limit?.until>now?limit.count+1:1,until:limit?.until>now?limit.until:now+900000}));return deny()}
 await bucket.delete(key);
 const token=bytesHex(crypto.getRandomValues(new Uint8Array(32)));
 await bucket.put('sessions/'+await digest(token),JSON.stringify({username,version:acc.version,expiry:now+sessionSeconds*1000}));
 await audit('success',acc.role);
 return new Response(null,{status:204,headers:{'Cache-Control':'no-store','Set-Cookie':'fw_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+sessionSeconds+(new URL(req.url).protocol==='https:'?'; Secure':'')}})
}
export async function localLogout(req,bucket){
 const token=sessionToken(req);if(token)await bucket.delete('sessions/'+await digest(token));
 return new Response(null,{status:204,headers:{'Set-Cookie':'fw_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'}})
}
