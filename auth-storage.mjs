// Authentication records live in D1; catalog, images and audit records remain in R2.
const isAuthKey = key => /^(accounts|google-accounts|sessions|limits|login-history)\//.test(key);
const stores=new WeakMap();
export function authStorage(bucket,db){
 if(!db)throw Error('AUTH_DB binding is required');
 const prior=stores.get(bucket);if(prior?.db===db)return prior.store;
 const store={
  async get(key){
   if(!isAuthKey(key))return bucket.get(key);
   const row=await db.prepare('SELECT value FROM auth_records WHERE key = ?').bind(key).first();
   return row?{json:async()=>JSON.parse(row.value),text:async()=>row.value}:null;
  },
  async put(key,value,options){
   if(!isAuthKey(key))return bucket.put(key,value,options);
   const create=options?.onlyIf?.etagDoesNotMatch==='*';
   const query=create?'INSERT OR IGNORE INTO auth_records (key,value) VALUES (?,?)':'INSERT INTO auth_records (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value';
   const result=await db.prepare(query).bind(key,String(value)).run();
   return create&&!result.meta.changes?null:{key};
  },
  async delete(keys){
   for(const key of Array.isArray(keys)?keys:[keys]){
    if(isAuthKey(key))await db.prepare('DELETE FROM auth_records WHERE key = ?').bind(key).run();
    else await bucket.delete(key);
   }
  },
  async list(options={}){
   if(!isAuthKey(options.prefix||''))return bucket.list(options);
   const limit=Math.min(options.limit||1000,1000);
   const result=await db.prepare('SELECT key,length(value) AS size FROM auth_records WHERE key >= ? AND key < ? AND key > ? ORDER BY key LIMIT ?').bind(options.prefix,options.prefix+'\uffff',options.cursor||'',limit+1).all();
   const truncated=result.results.length>limit,objects=result.results.slice(0,limit);
   return {objects,truncated,cursor:truncated?objects.at(-1).key:undefined};
  }
 };
 stores.set(bucket,{db,store});return store;
}
