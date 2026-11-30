import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../handler.mjs';

const origin = 'https://store.example';
const owner = { owner: 'owner@example.test', email: 'owner@example.test', userId: 'owner' };
const listEmpty = async () => ({objects: []});

function request(context = {}, headers = {}, list = listEmpty, method = 'POST') {
  const req = new Request(origin + '/api/maintenance', {method, headers});
  return handle(req, {list}, () => new Response(), context);
}


test('empty trash requires confirmation and permanently removes only the displayed items', async()=>{
 const saved=new Map();
 const bucket={
  list:async({prefix})=>({objects:[...saved.keys()].filter(key=>key.startsWith(prefix)).map(key=>({key}))}),
  get:async key=>saved.has(key)?{json:async()=>JSON.parse(saved.get(key))}:null,
  put:async(key,value)=>saved.set(key,value),delete:async key=>saved.delete(key)
 };
 const api=(route,data,context=owner)=>handle(new Request(origin+'/api/'+route,data?{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)
 }:{}),bucket,()=>new Response(),context);
 const catalog=await (await api('catalog')).json();
 const items=['first','second'].map(key=>({key,target:'category',id:key,label:key,expires:Date.now()+86400000,snapshot:{}}));
 saved.set('records/1-seed~state',JSON.stringify({kind:'state',catalog,ledger:[],trash:items}));
 const body={confirm:true,keys:['first']};
 assert.equal((await api('empty-trash',body,{})).status,401);
 assert.equal((await api('empty-trash',{...body,confirm:false})).status,400);
 assert.equal((await api('empty-trash',body)).status,201);
 assert.deepEqual((await (await api('trash')).json()).map(item=>item.key),['second']);
 assert.equal((await api('restore',{key:'first'})).status,410);
 assert.equal((await api('empty-trash',body)).status,200);
 assert.equal((await (await api('history')).json())[0].action,'empty-trash');
 assert.deepEqual(await (await api('catalog')).json(),catalog);
});

test('anonymous calls and bad service credentials cannot start cleanup', async () => {
  const noStorage = () => assert.fail('anonymous request reached storage');
  for (const context of [{}, {maintenanceToken: crypto.randomUUID()}]) {
    assert.equal((await request(context, {}, noStorage)).status, 401);
    assert.equal((await request(context, {Authorization: 'Bearer wrong'}, noStorage)).status, 401);
  }
  assert.equal((await request({}, {}, noStorage, 'GET')).status, 405);
});

test('only an authorized admin from the same origin can run manual cleanup', async () => {
  const viewer = {...owner, userId: 'viewer', email: 'viewer@example.test'};
  assert.equal((await request(viewer, {Origin: origin})).status, 403);
  assert.equal((await request(owner)).status, 403);
  assert.equal((await request(owner, {Origin: 'https://other.example'})).status, 403);
  const result = await request(owner, {Origin: origin});
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {purged: 0});
});

test('the scheduler can run cleanup with a configured credential', async () => {
  const token = crypto.randomUUID();
  const result = await request({maintenanceToken: token}, {Authorization: 'Bearer ' + token});
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), {purged: 0});
});
