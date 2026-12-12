import http from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {handle,purgeExpired} from './handler.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const db=process.env.FORMWORK_DATA||path.join(root,'.local-data');
const port=Number(process.env.FORMWORK_PORT||4179),origin='http://127.0.0.1:'+port;
const bucket={async delete(k){await fs.rm(path.join(db,k),{force:true})},async list({prefix}){let names;try{names=await fs.readdir(path.join(db,prefix))}catch(e){if(e.code!=='ENOENT')throw e;names=[]}return {objects:names.filter(n=>!n.endsWith('.tmp')).sort().map(n=>({key:prefix+n}))}},async get(k){try{const body=await fs.readFile(path.join(db,k));return {body,json:()=>JSON.parse(body)}}catch(e){if(e.code==='ENOENT')return null;throw e}},async put(k,data,options){const file=path.join(db,k);await fs.mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(tmp,data instanceof Blob?data.stream():data);if(options?.onlyIf){try{await fs.link(tmp,file)}catch(e){if(e.code==='EEXIST')return null;throw e}finally{await fs.unlink(tmp)}}else await fs.rename(tmp,file)}};
setInterval(()=>purgeExpired(bucket).catch(e=>console.error('Trash cleanup:',e.message)),60000).unref();
http.createServer(async(req,res)=>{try{if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403).end();return}const input=new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})});
const email=process.env.FORMWORK_OWNER_EMAIL,password=process.env.FORMWORK_LOCAL_PASSWORD;
const digest=value=>createHash('sha256').update(value).digest();
const authorized=email&&password&&timingSafeEqual(digest(req.headers.authorization||''),digest('Basic '+Buffer.from(email+':'+password).toString('base64')));
if(email&&password&&!req.headers.authorization&&!req.headers.cookie&&req.url==='/admin'){res.writeHead(401,{'WWW-Authenticate':'Basic realm="Formwork Admin"'}).end('Sign in or open /login for a store account');return}
const context={maintenanceToken:process.env.FORMWORK_MAINTENANCE_TOKEN,ip:req.socket.remoteAddress,owner:email,...(authorized?{userId:'local-owner',email}:{})};
const r=await handle(input,bucket,async p=>{if(p==='/'||p==='/admin')p='/index.html';if(!['/home-strip.js','/home-strip.css','/assets/shirt-dee-dee-mark.png','/assets/shirt-dee-dee-mark.svg','/assets/favicon-default.svg','/audit-export.mjs','/vendor/exceljs.min.js','/index.html','/workspace.html','/classic.html','/login.html','/login.js','/app.js','/quote-pdf.js','/vendor/pdfmake.min.js','/vendor/Sarabun-Regular.ttf'].includes(p)&&!/^\/assets\/[0-3]\.jpg$/.test(p))return new Response(null,{status:404});return new Response(await fs.readFile(path.join(root,p)),{headers:{'content-type':p.endsWith('.css')?'text/css;charset=utf-8':(p.endsWith('.js')||p.endsWith('.mjs'))?'text/javascript;charset=utf-8':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':p.endsWith('.ttf')?'font/ttf':p.endsWith('.jpg')?'image/jpeg':'text/html;charset=utf-8'}})},context);if(r.status===401&&req.url.startsWith('/admin')&&email&&password)res.setHeader('WWW-Authenticate','Basic realm="Formwork Admin", charset="UTF-8"');res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){console.error(e.message);res.writeHead(500).end('Server error')}}).listen(port,'127.0.0.1',()=>console.log(origin));
