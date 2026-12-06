import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {authStorage} from '../auth-storage.mjs';
import {writeLoginHistory,readLoginHistory} from '../login-history.mjs';
import {writeAccount,localLogin} from '../accounts.mjs';
import {handle} from '../handler.mjs';
function store(){const sql=new DatabaseSync(':memory:');sql.exec('CREATE TABLE auth_records(key TEXT PRIMARY KEY,value TEXT)');const db={prepare(q){let args=[];return {bind(...v){args=v;return this},async run(){const r=sql.prepare(q).run(...args);return {meta:{changes:r.changes}}},async first(){return sql.prepare(q).get(...args)},async all(){return {results:sql.prepare(q).all(...args)}}}}};return authStorage({get:async()=>null,list:async()=>({objects:[]}),put:async()=>{},delete:async()=>{}},db)}
test('login history is paginated in D1, newest first, and never accepts unrelated cursors',async()=>{
 const bucket=store();for(let i=0;i<53;i++)await writeLoginHistory(bucket,{provider:'local',account:'staff'+i,role:'admin',result:'success',ip:'203.0.113.5'});
 const first=await readLoginHistory(bucket);assert.equal(first.rows.length,50);assert.ok(first.cursor);
 const next=await readLoginHistory(bucket,first.cursor);assert.equal(next.rows.length,3);assert.equal(next.cursor,null);
 assert.equal(new Set([...first.rows,...next.rows].map(r=>r.account)).size,53);
 assert.ok(first.rows.every((r,i)=>!i||r.time<=first.rows[i-1].time));
 await assert.rejects(readLoginHistory(bucket,'accounts/admin'));
});
test('only admins and owners can read login history; responses are not cached',async()=>{
 const bucket=store(),origin='https://store.example';
 const get=cookie=>handle(new Request(origin+'/api/login-history',{headers:cookie?{Cookie:cookie}:{}}),bucket,()=>new Response(''),{});
 assert.equal((await get()).status,401);
 for(const role of ['viewer','admin']){
 await writeAccount(bucket,{username:role,password:'test-password-123',role,create:true});
 const login=await localLogin(new Request(origin+'/api/login'),bucket,{username:role,password:'test-password-123'},'203.0.113.5');
 const r=await get(login.headers.get('Set-Cookie').split(';')[0]);
 assert.equal(r.status,role==='admin'?200:401);
 if(role==='admin'){assert.match(r.headers.get('Cache-Control'),/no-store/);const result=await r.json();assert.ok(result.rows.some(row=>row.account==='admin'&&row.role==='admin'&&row.result==='success'));assert.ok(!JSON.stringify(result).includes('test-password-123'))}
 }
});
