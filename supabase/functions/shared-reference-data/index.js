import {tables,sanitize} from './sanitize.mjs';
const ktopUrl='https://enefadyhmhfphtochlku.supabase.co';
const ktopKey='sb_publishable__8Ru0l0wfQo8e5Ljq1ZQ7Q_LYtCAP-p';
const cors={'Access-Control-Allow-Origin':'https://hitoputube-creator.github.io','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'GET, OPTIONS','Vary':'Origin','Content-Type':'application/json','Cache-Control':'no-store'};

const RECP='[기록] ';
async function signRecordFiles(rows,base,secret){
 const items=rows.map(r=>{try{return {r,d:JSON.parse(String(r.file_name).slice(RECP.length))};}catch(_){return null;}}).filter(Boolean);
 const paths=[...new Set(items.flatMap(x=>(x.d.files||[]).map(f=>f.path).filter(Boolean)))];
 const map=new Map();
 for(let i=0;i<paths.length;i+=100){
  const res=await fetch(base+'/storage/v1/object/sign/building-materials',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600,paths:paths.slice(i,i+100)}),signal:AbortSignal.timeout(15000)});
  if(!res.ok)continue;
  for(const it of await res.json())if(it&&it.signedURL&&!it.error)map.set(it.path,base+'/storage/v1'+it.signedURL);
 }
 for(const x of items){x.d.files=(x.d.files||[]).map(f=>{const o={name:f.name};if(f.path&&map.has(f.path))o.url=map.get(f.path);else if(f.url)o.url=f.url;return o;});x.r.file_name=RECP+JSON.stringify(x.d);}
 return rows;
}
async function signMaterials(rows,base,secret){
 const pre=base+'/storage/v1/object/authenticated/building-materials/';
 const list=rows.filter(r=>String(r.cloudinary_url||'').startsWith(pre));const map=new Map();
 for(let i=0;i<list.length;i+=100){
  const res=await fetch(base+'/storage/v1/object/sign/building-materials',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600,paths:list.slice(i,i+100).map(r=>r.cloudinary_url.slice(pre.length))}),signal:AbortSignal.timeout(15000)});
  if(!res.ok)continue;
  for(const it of await res.json())if(it&&it.signedURL&&!it.error)map.set(it.path,base+'/storage/v1'+it.signedURL);
 }
 return rows.map(r=>{const u=String(r.cloudinary_url||'');return u.startsWith(pre)?{...r,cloudinary_url:map.get(u.slice(pre.length))||''}:r;});
}
export async function handle(req) {
 const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='GET')return reply({error:'Read only'},405);
 const table=new URL(req.url).searchParams.get('table');
 if(!tables.includes(table))return reply({error:'Unsupported reference type'},400);
 const token=req.headers.get('Authorization');
 if(!/^Bearer [\w.-]+$/.test(token||''))return reply({error:'Login required'},401);
 try {
  // KTOP JWT is validated by its issuing Auth server, never merely decoded.
  const authHeaders={apikey:ktopKey,Authorization:token};
  const auth=await fetch(ktopUrl+'/auth/v1/user',{headers:authHeaders,signal:AbortSignal.timeout(10000)});
  if(!auth.ok)return reply({error:'Invalid session'},401);
  const user=await auth.json();
  if(!user.id||!user.email||!user.email_confirmed_at)return reply({error:'Verified account required'},403);
  const membership=await fetch(ktopUrl+'/rest/v1/office_members?email=eq.'+encodeURIComponent(user.email.toLowerCase())+'&active=eq.true&select=email,active',{headers:authHeaders,signal:AbortSignal.timeout(10000)});
  if(!membership.ok)return reply({error:'Office access denied'},403);
  const members=await membership.json();
  if(!members.some(m=>m.email===user.email.toLowerCase()&&m.active===true))return reply({error:'Office access denied'},403);
  const sourceUrl=Deno.env.get('SUPABASE_URL');const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const rows=[];
  for(let offset=0;offset<10000;offset+=1000){
   const srcTable=table==='building_sales_contacts'?'buildings':table==='building_records'?'building_files':table;const res=await fetch(sourceUrl+'/rest/v1/'+srcTable+'?select=*'+(table==='building_records'?'&file_name=like.'+encodeURIComponent('[기록] *'):'')+'&order='+ (table==='land_block_sources'?'block_id':'id')+'.asc&limit=1000&offset='+offset,{headers:{apikey:secret,Authorization:'Bearer '+secret},signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw new Error('Source unavailable');
   const page=await res.json();rows.push(...page.map(row=>sanitize(table,row)).filter(Boolean));if(page.length<1000)return reply(table==='building_records'?await signRecordFiles(rows,sourceUrl,secret):table==='building_files'||table==='building_floors'?await signMaterials(rows,sourceUrl,secret):rows);
  }
  return reply({error:'Reference result exceeds supported size'},503);
 }catch(_){return reply({error:'Shared reference temporarily unavailable'},503);}
}
Deno.serve(handle);
