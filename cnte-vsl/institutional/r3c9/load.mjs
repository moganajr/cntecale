import assert from 'node:assert/strict';
import fs from 'node:fs';
const {passwords}=JSON.parse(fs.readFileSync('/test/creds-new.json'));
const issuer='http://127.0.0.1:15556/dex',origin='https://127.0.0.1:18083';

const unescape=x=>x.replaceAll('&amp;','&').replaceAll('&#38;','&').replaceAll('&#34;','"');
const req=(path,opts={})=>fetch(origin+path,{redirect:'manual',...opts});
const cookie=(res,name)=>res.headers.getSetCookie().find(c=>c.startsWith(name+'='))?.split(';')[0];
async function signIn(role){
 const start=await req('/login');assert.equal(start.status,303);
 const tx=cookie(start,'__Host-vsl-login');assert.ok(tx);
 let url=new URL(start.headers.get('location')),cookies=new Map(),method='GET',body,submitted=false;
 for(let i=0;i<15;i++){
  if(url.origin===origin&&url.pathname==='/callback'){
   const res=await req(url.pathname+url.search,{headers:{cookie:tx}});assert.equal(res.status,303);
   const sid=cookie(res,'__Host-vsl-session');assert.ok(sid);assert.ok(res.headers.getSetCookie().some(c=>c.startsWith('__Host-vsl-session=')&&c.includes('Secure; HttpOnly; SameSite=Lax')));
   assert.equal((await req(url.pathname+url.search,{headers:{cookie:tx}})).status,400);
   return sid;
  }
  assert.equal(url.origin,new URL(issuer).origin);
  const headers={cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')};
  if(method==='POST')headers['content-type']='application/x-www-form-urlencoded';
  const res=await fetch(url,{redirect:'manual',method,body,headers,signal:AbortSignal.timeout(10000)});
  for(const c of res.headers.getSetCookie()){const v=c.split(';')[0],j=v.indexOf('=');cookies.set(v.slice(0,j),v.slice(j+1));}
  if(res.status>=300&&res.status<400){url=new URL(res.headers.get('location'),url);method='GET';body=undefined;continue;}
  const html=await res.text(),form=html.match(/<form\b[^>]*action=["']([^"']*)["'][^>]*>/i);
  if(form&&!submitted&&/name=["']login["']/.test(html)&&/name=["']password["']/.test(html)){url=new URL(unescape(form[1]),url);method='POST';body=new URLSearchParams({login:role+'@vsl.invalid',password:passwords[role]});submitted=true;continue;}
  if(!submitted){const link=html.match(/href=["']([^"']*\/auth\/local[^"']*)["']/i);if(link){url=new URL(unescape(link[1]),url);continue;}}
  throw Error('Provider login did not reach HTTPS callback; status='+res.status);
 }
 throw Error('Redirect limit');
}

const roles=['student','lecturer','head','qa','admin'];
const sessions=[];
const inst='/institutional';
assert.equal((await req(inst)).status,401);
for(const role of roles) sessions.push({role,headers:{cookie:await signIn(role)}});
function scoped(html,role){
 return html.includes('Institutional laboratory management') && html.includes('synthetic-chem-a') &&
 (role==='student'||role==='lecturer' ? !html.includes('synthetic-chem-b')&&!html.includes('synthetic-phys-a') :
 role==='head' ? html.includes('synthetic-chem-b')&&!html.includes('synthetic-phys-a') : html.includes('synthetic-phys-a'));
}
let total=0,failures=0;
try {
 for(const concurrency of [25,50,100]){
  const lat=[],errors=[];let cursor=0;const n=500,started=performance.now();
  await Promise.all(Array.from({length:concurrency},async()=>{while(true){
   const i=cursor++;if(i>=n)return;const s=sessions[i%5],t=performance.now();
   try{const r=await req(inst,{headers:s.headers,signal:AbortSignal.timeout(15000)});const html=await r.text();if(r.status!==200||!scoped(html,s.role))errors.push(r.status===200?'scope':String(r.status));}
   catch(e){errors.push(e.name);}
   finally{lat.push(performance.now()-t);}
  }}));
  lat.sort((a,b)=>a-b);const pct=p=>Math.round(lat[Math.ceil(lat.length*p)-1]);
  const elapsed=performance.now()-started;total+=n;failures+=errors.length;
  console.log(JSON.stringify({concurrency,requests:n,errors:errors.length,errorTypes:[...new Set(errors)],p50ms:pct(.50),p95ms:pct(.95),p99ms:pct(.99),maxMs:pct(1),elapsedMs:Math.round(elapsed),rps:Math.round(n*1000/elapsed)}));
  assert.equal(errors.length,0);assert.ok(pct(.95)<5000,'p95 gate 5s');
  await new Promise(r=>setTimeout(r,2000));
 }
 const preview=await req(inst+'/cale-preview?cohort=synthetic-chem-a',{headers:sessions[1].headers});
 assert.equal(preview.status,200);const records=(await preview.json()).data.records;
 assert.equal(records.length,1);assert.equal(records[0].id,fs.readFileSync('/test/accepted-id','utf8'));assert.equal(Number(records[0].score),100);
 console.log(JSON.stringify({total,failures,distinctSyntheticIdentities:5,approvedEvidencePreserved:true}));
} finally {
 for(const s of sessions){
  const r=await req(inst,{headers:s.headers});const html=await r.text();
  const csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1];if(csrf)await req('/logout',{method:'POST',headers:{...s.headers,origin,'content-type':'application/x-www-form-urlencoded','x-vsl-csrf':csrf},body:new URLSearchParams({csrf})});
 }
}
