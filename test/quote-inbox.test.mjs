import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {handle} from '../handler.mjs';

const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const origin='https://store.example';
const owner={userId:'owner',email:'owner@example.com',owner:'owner@example.com'};

test('the existing public form feeds a private inbox with reversible status',async()=>{
 const objects=new Map();
 const bucket={
  list:async({prefix})=>({objects:[...objects.keys()].filter(key=>key.startsWith(prefix)).sort().map(key=>({key}))}),
  get:async key=>objects.get(key)||null,
  put:async(key,value)=>objects.set(key,{json:async()=>JSON.parse(value)})
 };
 const request=(path,context={},body)=>{
  const options=body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)};
  return handle(new Request(origin+'/api/'+path,options),bucket,async()=>new Response(''),context);
 };
 const quote={items:'เสื้อทดสอบ',org:'ร้านทดสอบ',contact:'test@example.com',quantity:20};
 const created=await request('inquiry',{},quote);
 assert.equal(created.status,200);
 const {id}=await created.json();
 assert.ok(id);
 assert.equal((await request('requests')).status,401);
 const unprivileged={...owner,userId:'viewer',email:'viewer@example.com'};
 assert.equal((await request('requests',unprivileged)).status,403);
 assert.equal((await request('request-status',unprivileged,{id,done:true})).status,403);
 const response=await request('requests',owner);
 assert.match(response.headers.get('cache-control'),/no-store/);
 let [row]=await response.json();
 assert.deepEqual({items:row.items,org:row.org,contact:row.contact,quantity:row.quantity},quote);
 assert.equal(row.id,id);assert.equal(row.done,false);
 for(const done of [true,false]){
  await new Promise(resolve=>setTimeout(resolve,2));
  assert.equal((await request('request-status',owner,{id,done})).status,201);
  [row]=await (await request('requests',owner)).json();
  assert.equal(row.done,done);
 }
});

test('both admin layouts link to the inbox; it keeps the visible status in sync with saves',async()=>{
 class Node{
  constructor(tag,text){this.tag=tag;this.textContent=text;this.children=[];this.dataset={};this.attrs={}}
  append(...nodes){this.children.push(...nodes)}
  prepend(node){this.children.unshift(node)}
  replaceChildren(...nodes){this.children=[...nodes]}
  setAttribute(key,value){this.attrs[key]=value}
  removeAttribute(key){delete this.attrs[key]}
  querySelectorAll(tag){return this.children.flatMap(node=>[...(node.tag===tag?[node]:[]),...node.querySelectorAll(tag)])}
 }
 const el=(tag,text)=>new Node(tag,text),btn=(text,onclick)=>Object.assign(el('button',text),{onclick});
 const between=(first,last)=>{const start=source.indexOf(first),end=source.indexOf(last,start);assert.ok(start>=0&&end>start);return source.slice(start,end)};
 for(const workspace of [true,false]){
  const panel=el('main'),nav=el('nav'),msg=el('p'),calls=[];
  let fail=false;
  const row={id:'abcdefgh-1234',org:'<b>ร้านทดสอบ</b>',items:'เสื้อทดสอบ',quantity:20,contact:'test@example.com',time:'2026-12-08T00:00:00Z',done:false};
  const context=vm.createContext({
   workspace,panel,el,btn,data:{sections:[]},isAdmin:true,location:{hash:'#requests'},history:{replaceState(){}},document:{},
   $:id=>id==='adminNav'?nav:msg,openPanel:label=>panel.replaceChildren(el('h2',label)),brandName:()=> 'SHIRT DEE DEE',
   fetch:async(path,options)=>{calls.push([path,options.cache]);return new Response(JSON.stringify([row]))},
   postChange:async(route,body)=>{calls.push([route,body.id,body.done]);if(fail)throw Error('offline')}
  });
  vm.runInContext(between('const adminGroups=','let disposeHero;')+between('function renderQuoteRequests(','async function initialize('),context);
  context.admin('requests');
  await new Promise(resolve=>setImmediate(resolve));
  const navItem=(workspace?nav:panel).querySelectorAll(workspace?'a':'button').find(item=>item.textContent==='คำขอใบเสนอราคา');
  assert.ok(navItem);
  assert.deepEqual(calls[0],['/api/requests','no-store']);
  const [detail]=panel.querySelectorAll('details');
  const [summary]=detail.querySelectorAll('summary'),[check]=detail.querySelectorAll('input');
  assert.equal(summary.textContent,'<b>ร้านทดสอบ</b> · abcdefgh · รอดำเนินการ');
  assert.equal(check.checked,false);
  check.checked=true;await check.onchange();
  assert.deepEqual(calls[1],['request-status',row.id,true]);
  assert.match(summary.textContent,/ดำเนินการแล้ว$/);
  fail=true;check.checked=false;await check.onchange();
  assert.equal(check.checked,true);assert.equal(check.disabled,false);
  assert.match(summary.textContent,/ดำเนินการแล้ว$/);
  assert.match(detail.children.find(x=>x.attrs.role==='status').textContent,/ไม่สำเร็จ/);
 }
});
