// Aggregate counters only: no visitor IDs, raw referrers, IPs or user agents stored.
export async function insightsTable(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS shop_insights (day TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,kind,target))').run();
}
export function insightSource(referrer,origin){
 try{const h=new URL(referrer).hostname.toLowerCase();if(h===new URL(origin).hostname)return 'direct';if(/(^|\.)google\.(com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/.test(h))return 'google';if(/(^|\.)(facebook.com|fb.com|instagram.com)$/.test(h))return 'social';if(/(^|\.)(line.me|lin.ee)$/.test(h))return 'line';return 'other'}catch{return 'direct'}
}
export async function saveInsight(db,event,req,catalog,now=Date.now()){
 if(!db)return false;
 const day=new Date(now+25200000).toISOString().slice(0,10);let pairs=[];
 if(event.kind==='visit'){
 const ua=req.headers.get('User-Agent')||'';const device=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)?'tablet':/Mobile|iPhone/i.test(ua)?'mobile':'desktop';
 pairs=[['source',insightSource(event.referrer,req.url)],['device',device]];
 }else if(event.kind==='contact'&&['line','phone','email'].includes(event.target))pairs=[['contact',event.target]];
 else if(event.kind==='category'&&catalog.sections.some(s=>s.id===event.target))pairs=[['category',event.target]];
 else if(event.kind==='image'&&catalog.sections.some(s=>s.images?.some(i=>i.src===event.target)))pairs=[['image',event.target]];
 else return false;
 await insightsTable(db);
 await db.batch(pairs.map(([kind,target])=>db.prepare('INSERT INTO shop_insights(day,kind,target,count) VALUES(?,?,?,1) ON CONFLICT(day,kind,target) DO UPDATE SET count=count+1').bind(day,kind,target)));
 return true;
}
export async function readInsights(db,days=30,now=Date.now()){
 days=[7,30,90].includes(days)?days:30;
 const start=new Date(now+25200000-(days-1)*86400000).toISOString().slice(0,10);
 if(!db)return {available:false,days,rows:[]};
 await insightsTable(db);
 const result=await db.prepare('SELECT kind,target,SUM(count) AS count FROM shop_insights WHERE day>=? GROUP BY kind,target ORDER BY count DESC LIMIT 1000').bind(start).all();
 const first=await db.prepare('SELECT MIN(day) AS day FROM shop_insights').first();
 return {available:true,days,start,firstDay:first?.day||null,rows:result.results||[]};
}
