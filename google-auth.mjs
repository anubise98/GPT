import {writeLoginHistory} from './login-history.mjs';
const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const un64 = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
const cookieName = '__Host-fw_google';
const cookie = (value,age=600) => `${cookieName}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const response = (body,status=400,headers={}) => new Response(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer',...headers}});
export const googleReady = env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_OWNER_EMAIL && env.AUTH_ORIGIN);
async function signingKey(secret){return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
async function seal(data,secret){const payload=b64(enc.encode(JSON.stringify(data)));return payload+'.'+b64(await crypto.subtle.sign('HMAC',await signingKey(secret),enc.encode(payload)))}
async function unseal(value,secret){
 const [payload,sig,...extra]=value.split('.');
 if(extra.length||!payload||!sig||!await crypto.subtle.verify('HMAC',await signingKey(secret),un64(sig),enc.encode(payload)))throw Error('Invalid state');
 return JSON.parse(new TextDecoder().decode(un64(payload)));
}
export async function verifyGoogleToken(token,{clientId,nonce,owner},fetcher=fetch){
 if(typeof token!=='string'||token.length>20000)throw Error('Invalid token');
 const parts=token.split('.');if(parts.length!==3)throw Error('Invalid token');
 const header=JSON.parse(new TextDecoder().decode(un64(parts[0])));
 if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Invalid algorithm');
 const keysResponse=await fetcher('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(10000)});
 if(!keysResponse.ok)throw Error('Keys unavailable');
 const {keys}=await keysResponse.json(),jwk=keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&k.use==='sig');
 if(!jwk)throw Error('Unknown key');
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,un64(parts[2]),enc.encode(parts[0]+'.'+parts[1])))throw Error('Invalid signature');
 const claims=JSON.parse(new TextDecoder().decode(un64(parts[1]))),now=Math.floor(Date.now()/1000);
 if(!['https://accounts.google.com','accounts.google.com'].includes(claims.iss)||claims.aud!==clientId||(claims.azp&&claims.azp!==clientId)||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+60||claims.nonce!==nonce||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255||claims.email_verified!==true||typeof claims.email!=='string'||claims.email.toLowerCase()!==owner.toLowerCase())throw Error('Unauthorized identity');
 return claims;
}
export async function googleAuth(request,env,fetcher=fetch){
 const url=new URL(request.url);
 if(url.pathname==='/api/auth-options')return response(JSON.stringify({google:googleReady(env)}),200,{'Content-Type':'application/json'});
 if(!['/auth/google','/auth/google/callback'].includes(url.pathname))return null;
 if(request.method!=='GET')return response('Method not allowed',405);
 if(!googleReady(env))return response('ยังไม่ได้ตั้งค่าการเข้าสู่ระบบด้วย Google',503,{'Content-Type':'text/plain;charset=utf-8'});
 if(url.origin!==env.AUTH_ORIGIN||url.protocol!=='https:')return response('Invalid origin',400);
 const audit=(result,account='',role='',reason='')=>writeLoginHistory(env.BUCKET,{provider:'google',account,role,result,ip:request.headers.get('cf-connecting-ip'),reason});
 const redirect=env.AUTH_ORIGIN+'/auth/google/callback';
 if(url.pathname==='/auth/google'){
  const data={state:random(),nonce:random(),verifier:random(),expires:Date.now()+600000};
  const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  target.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirect,response_type:'code',scope:'openid email',state:data.state,nonce:data.nonce,code_challenge:b64(await crypto.subtle.digest('SHA-256',enc.encode(data.verifier))),code_challenge_method:'S256',prompt:'select_account'});
  return response(null,302,{Location:target.href,'Set-Cookie':cookie(await seal(data,env.GOOGLE_CLIENT_SECRET))});
 }
 try{
  const stored=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!stored||stored.length>4096)throw Error('Missing state');
  const data=await unseal(stored,env.GOOGLE_CLIENT_SECRET);
  if(data.expires<=Date.now()||data.state!==url.searchParams.get('state')||url.searchParams.has('error')||!url.searchParams.get('code'))throw Error('Invalid callback');
  const tokensResponse=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code:url.searchParams.get('code'),code_verifier:data.verifier,redirect_uri:redirect,grant_type:'authorization_code'}),signal:AbortSignal.timeout(10000)});
  if(!tokensResponse.ok)throw Error('Code exchange failed');
  const tokens=await tokensResponse.json();
  const claims=await verifyGoogleToken(tokens.id_token,{clientId:env.GOOGLE_CLIENT_ID,nonce:data.nonce,owner:env.GOOGLE_OWNER_EMAIL},fetcher);
  // Never store Google access/refresh tokens or Gmail contents.
  const identity={provider:'google',sub:claims.sub,email:claims.email.toLowerCase(),role:'owner'};
  await env.BUCKET.put('google-accounts/'+await hash(claims.sub),JSON.stringify({...identity,lastLogin:new Date().toISOString()}));
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
  await env.BUCKET.put('sessions/'+await hash(token),JSON.stringify({...identity,expiry:Date.now()+8*3600000}));
  await audit('success',claims.email.toLowerCase(),'owner');
  const headers=new Headers({Location:'/admin','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
  headers.append('Set-Cookie',cookie('',0));
  headers.append('Set-Cookie',`fw_session=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800`);
  return new Response(null,{status:303,headers});
 }catch{await audit('failed','','','google_verification_failed');return response(null,303,{Location:'/login?error=google','Set-Cookie':cookie('',0)})}
}
