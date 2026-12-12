import fs from 'node:fs';
import {createHash} from 'node:crypto';
const files={};for(const name of ['home-strip.js','home-strip.css','audit-export.mjs','index.html','workspace.html','classic.html','login.html','login.js','app.js','quote-pdf.js',...fs.readdirSync('vendor').map(n=>'vendor/'+n),...fs.readdirSync('assets').map(n=>'assets/'+n)])files['/'+name]=fs.readFileSync(name).toString('base64');
const versions=Object.fromEntries(Object.entries(files).filter(([path])=>!path.endsWith('.html')).map(([path,data])=>[path,createHash('sha256').update(data,'base64').digest('hex').slice(0,20)]));
for(const path of Object.keys(files).filter(path=>path.endsWith('.html'))){
 const html=Buffer.from(files[path],'base64').toString('utf8').replace(/(src|href)="(\/[^"]+\.(?:js|css))"/g,(match,attr,src)=>versions[src]?attr+'="'+src+'?v='+versions[src]+'"':match);
 files[path]=Buffer.from(html).toString('base64')
}
function staticAsset(path,req){
 if(!Object.hasOwn(files,path))return reply('',404);
 const ext=path.split('.').pop(),version=versions[path];
 const mime={css:'text/css;charset=utf-8',png:'image/png',svg:'image/svg+xml',jpg:'image/jpeg',js:'text/javascript;charset=utf-8',mjs:'text/javascript;charset=utf-8',ttf:'font/ttf',html:'text/html;charset=utf-8',txt:'text/plain;charset=utf-8'};
 const headers={'Content-Type':mime[ext]||'application/octet-stream'};
 if(version){
  headers.ETag='"'+version+'"';
  headers['Cache-Control']=new URL(req.url).searchParams.get('v')===version?'public, max-age=31536000, immutable':'public, max-age=0, must-revalidate';
  if(req.headers.get('If-None-Match')===headers.ETag)return new Response(null,{status:304,headers})
 }
 return new Response(Uint8Array.from(atob(files[path]),c=>c.charCodeAt(0)),{headers})
}
const entry=fs.readFileSync('login-history.mjs','utf8')+'\n'+fs.readFileSync('insights.mjs','utf8')+'\n'+fs.readFileSync('seo.mjs','utf8')+'\n'+fs.readFileSync('accounts.mjs','utf8').replace(/^import .*?;\r?\n/gm,'')+'\n'+fs.readFileSync('handler.mjs','utf8').replace(/^import .*?;\r?\n/gm,'')+'\nconst files='+JSON.stringify(files)+';\nconst versions='+JSON.stringify(versions)+';\n'+staticAsset.toString()+'\n'+`export default {async scheduled(event,env,ctx){ctx.waitUntil(purgeExpired(env.BUCKET))},fetch(req,env){return handle(req,env.BUCKET,path=>staticAsset(path,req),{googleOwner:env.GOOGLE_OWNER_EMAIL,maintenanceToken:env.FORMWORK_MAINTENANCE_TOKEN,ip:req.headers.get('cf-connecting-ip'),country:req.headers.get('cf-ipcountry'),cfToken:env.CF_API_TOKEN,cfZoneId:env.CF_ZONE_ID,db:env.AUTH_DB})}}`;
fs.mkdirSync('dist/server',{recursive:true});fs.writeFileSync('dist/server/index.js',entry);
