import test from 'node:test';
import assert from 'node:assert/strict';
import {googleAuth,verifyGoogleToken} from '../google-auth.mjs';
import {writeAccount,localLogin,localIdentity,localLogout} from '../accounts.mjs';
import worker from '../cloudflare-worker.mjs';
const origin='https://store.example',owner='owner@gmail.com';
const env={GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-only-secret',GOOGLE_OWNER_EMAIL:owner,AUTH_ORIGIN:origin,BUCKET:bucket()};
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'test-key',use:'sig'};
const b64=s=>Buffer.from(s).toString('base64url');
const claims={iss:'https://accounts.google.com',aud:env.GOOGLE_CLIENT_ID,sub:'google-user',email:owner,email_verified:true,nonce:'test-nonce',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600};
async function jwt(changes={}){const value=b64(JSON.stringify({alg:'RS256',kid:jwk.kid}))+'.'+b64(JSON.stringify({...claims,...changes}));return value+'.'+b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(value)))}
const certs=async()=>Response.json({keys:[jwk]});
function bucket(){const data=new Map();return {data,get:async k=>data.has(k)?{json:async()=>JSON.parse(data.get(k))}:null,put:async(k,v,opts)=>{if(opts?.onlyIf&&data.has(k))return null;data.set(k,v);return {key:k}},delete:async k=>data.delete(k),list:async({prefix})=>({objects:[...data.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))})}}
test('Google tokens require valid signature, owner email, nonce, issuer, audience and expiry',async()=>{
 const options={clientId:env.GOOGLE_CLIENT_ID,nonce:claims.nonce,owner};
 assert.equal((await verifyGoogleToken(await jwt(),options,certs)).sub,claims.sub);
 for(const change of [{email:'stranger@gmail.com'},{email_verified:false},{nonce:'other'},{aud:'another-client'},{azp:'another-client'},{iss:'https://evil.example'},{exp:0},{iat:Date.now()},{sub:''}])await assert.rejects(verifyGoogleToken(await jwt(change),options,certs));
 const token=await jwt();await assert.rejects(verifyGoogleToken(token.slice(0,token.lastIndexOf('.')+1)+b64('invalid signature'),options,certs));
});
test('Google authorization binds callback to browser state and uses PKCE',async()=>{
 const start=await googleAuth(new Request(origin+'/auth/google'),env);
 const target=new URL(start.headers.get('Location'));
 assert.equal(target.origin,'https://accounts.google.com');
 assert.equal(target.searchParams.get('scope'),'openid email');
 assert.equal(target.searchParams.get('code_challenge_method'),'S256');
 assert.match(start.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Lax/);
 let called=false;const fetcher=async()=>{called=true;throw Error()};
 for(const headers of [{},{Cookie:start.headers.get('Set-Cookie').split(';')[0]}]){
  const failed=await googleAuth(new Request(origin+'/auth/google/callback?state=wrong&code=fake',{headers}),env,fetcher);
  assert.equal(failed.headers.get('Location'),'/login?error=google');
 }
 assert.equal(called,false);
 assert.equal((await googleAuth(new Request('https://evil.example/auth/google'),env)).status,400);
 assert.equal((await googleAuth(new Request(origin+'/auth/google'),{})).status,503);
});
test('Google owner can log in, create a local admin, revoke its sessions, and log out',async()=>{
 const store=bucket(),config={...env,BUCKET:store};
 const start=await googleAuth(new Request(origin+'/auth/google'),config),target=new URL(start.headers.get('Location'));
 const callback=new Request(origin+'/auth/google/callback?state='+target.searchParams.get('state')+'&code=test-code',{headers:{Cookie:start.headers.get('Set-Cookie').split(';')[0],'cf-connecting-ip':'203.0.113.7'}});
 const done=await googleAuth(callback,config,async url=>url.includes('/token')?Response.json({id_token:await jwt({nonce:target.searchParams.get('nonce')})}):certs());
 assert.equal(done.headers.get('Location'),'/admin');
 const googleLog=[...store.data.entries()].filter(([k])=>k.startsWith('login-history/')).map(([,v])=>JSON.parse(v));
 assert.equal(googleLog[0].account,owner);assert.equal(googleLog[0].ip,'203.0.113.7');assert.equal(googleLog[0].result,'success');
 const sessionHeader=done.headers.getSetCookie().find(v=>v.startsWith('fw_session='));
 assert.match(sessionHeader,/Secure; HttpOnly; SameSite=Lax/);
 const session=sessionHeader.split(';')[0];
 const req=new Request(origin+'/admin',{headers:{Cookie:session}});
 assert.equal((await localIdentity(req,store,owner)).role,'owner');
 assert.equal(await localIdentity(req,store,'changed@gmail.com'),null);
 assert.equal(await writeAccount(store,{username:'staff',password:'test-password-123',role:'admin',create:true}),'');
 const account=await (await store.get('accounts/staff')).json();
 assert.notEqual(account.hash,'test-password-123');assert.ok(account.salt);
 const login=await localLogin(req,store,{username:'staff',password:'test-password-123'},'test-ip');assert.equal(login.status,204);
 const localReq=new Request(origin+'/admin',{headers:{Cookie:login.headers.get('Set-Cookie').split(';')[0]}});
 assert.equal((await localIdentity(localReq,store)).role,'admin');
 await writeAccount(store,{username:'staff',password:'new-password-123',role:'admin'});
 assert.equal(await localIdentity(localReq,store),null);
 await localLogout(req,store);assert.equal(await localIdentity(req,store,owner),null);
});
test('wrong local passwords are rate limited and no plaintext password is stored',async()=>{
 const store=bucket(),req=new Request(origin);
 await writeAccount(store,{username:'admin',password:'test-password-123',role:'admin',create:true});
 for(let i=0;i<8;i++)assert.equal((await localLogin(req,store,{username:'admin',password:'wrong'},'test-ip')).status,401);
 assert.equal((await localLogin(req,store,{username:'admin',password:'test-password-123'},'test-ip')).status,429);
 const logs=[...store.data.entries()].filter(([k])=>k.startsWith('login-history/')).map(([,v])=>JSON.parse(v));
 assert.equal(logs.filter(v=>v.result==='failed').length,8);assert.equal(logs.filter(v=>v.result==='blocked').length,1);assert.ok(logs.every(v=>v.ip==='test-ip'));
 assert.ok(![...store.data.values()].some(v=>v.includes('test-password-123')));
});
test('deployed Worker rejects ChatGPT identity headers',async()=>{
 const result=await worker.fetch(new Request(origin+'/api/session',{headers:{'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':owner}}),{BUCKET:bucket(),AUTH_DB:{},FORMWORK_OWNER_EMAIL:owner});
 assert.equal((await result.json()).admin,false);
});
