import assert from 'node:assert/strict';
import fs from 'node:fs';
const {passwords}=JSON.parse(fs.readFileSync('/test/creds-new.json'));
const issuer='http://127.0.0.1:15558/dex',origin='https://127.0.0.1:18085';
const phase=process.argv[2];assert.ok(['examine','restart'].includes(phase));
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

const labs={chem:'synthetic-chemistry',phys:'synthetic-physics'};
const cohorts={chem:'synthetic-chem-a',phys:'synthetic-phys-a'};
const path=l=>'/api/pilot/labs/'+labs[l]+'/exam';
const learners=['chem','phys'].flatMap(l=>[...'abcdefghijklmno'].map(i=>({role:l+'-'+i,lab:l,id:'synthetic-student-'+l+'-'+i})));
const faculty=[{role:'lecturer-a',lab:'chem'},{role:'lecturer-b',lab:'phys'}];
let checks=0;
function eq(a,b,msg){assert.equal(a,b,msg);checks++}
function ok(a,msg){assert.ok(a,msg);checks++}
async function session(s){s.headers={cookie:await signIn(s.role)};const r=await req('/institutional',{headers:s.headers});eq(r.status,200);s.csrf=(await r.text()).match(/name="csrf" value="([^"]+)"/)[1];}
async function api(s,route,status,data){const r=await req(route,{method:data===undefined?'GET':'POST',headers:{...s.headers,...(data===undefined?{}:{origin,'content-type':'application/json','x-vsl-csrf':s.csrf})},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(15000)});const body=await r.json();eq(r.status,status,s.role+' '+route+' '+JSON.stringify(body).slice(0,220));return body;}
async function preview(f){return (await api(f,'/institutional/cale-preview?cohort='+cohorts[f.lab],200)).data.records}
async function logout(s){const r=await req('/logout',{method:'POST',headers:{...s.headers,origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf:s.csrf})});eq(r.status,303)}
const chem=['ppe','calibrate:50','container','tare','weigh:NaCl:0.584','dissolve','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:100:true','fill','mix','record'].map(actionId=>({actionId}));
const series=[['supply:a','switch:a'],['switch:b','ammeter:a'],['ammeter:b','r1:a'],['ammeter:b','voltmeter:a'],['r1:b','r2:a'],['r2:b','supply:b'],['r2:b','voltmeter:b']];
const parallel=[['supply:a','switch:a'],['switch:b','ammeter:a'],['ammeter:b','r1:a'],['ammeter:b','r2:a'],['ammeter:b','voltmeter:a'],['r1:b','r2:b'],['r1:b','supply:b'],['r1:b','voltmeter:b']];
const leads=a=>a.map(x=>'lead:'+x.join('|'));
const phys=['safety',...['supply','r1','r2','ammeter','voltmeter','switch'].flatMap(i=>[i,'bench']),...leads(series),'power','notebook','power','topology',...leads(parallel),'power','notebook','power'].map(actionId=>({actionId}));phys.push({actionId:'notes',text:'The parallel circuit has lower total resistance and larger current at the same virtual supply voltage.'});
// Bounded sequential OIDC logins precede the 30-way examination burst.
for(const s of [...faculty,...learners])await session(s);
if(phase==='examine'){
 for(const f of faculty){await api(f,path(f.lab),201,{mode:'examination',durationMinutes:30,attemptLimit:1});eq((await preview(f)).length,0)}
 const ids=new Map();let started=performance.now();
 await Promise.all(learners.map(async s=>{const r=await api(s,path(s.lab)+'/start',201,{});ids.set(s.id,r.attempt.id);ok(!Object.hasOwn(r.attempt,'assessment'))}));ok(new Set(ids.values()).size===30);console.log('30 concurrent starts ms='+Math.round(performance.now()-started));
 await api(learners[0],path('phys'),403);
 await api(learners[0],path('chem')+'/action',400,{actionId:'ppe',studentId:learners[1].id});
 for(let i=0;i<Math.max(chem.length,phys.length);i++)await Promise.all(learners.filter(s=>i<(s.lab==='chem'?chem:phys).length).map(s=>api(s,path(s.lab)+'/action',200,(s.lab==='chem'?chem:phys)[i])));
 started=performance.now();await Promise.all(learners.map(async s=>{const r=await api(s,path(s.lab)+'/submit',200,{});eq(r.attempt.status,'submitted');ok(!Object.hasOwn(r.attempt,'assessment'));eq(r.attempt.id,ids.get(s.id))}));console.log('30 concurrent submits ms='+Math.round(performance.now()-started));
 for(const f of faculty){eq((await preview(f)).length,0);const r=await api(f,path(f.lab),200);eq(r.learners.length,15);for(const l of r.learners){eq(l.attempts.length,1);eq(l.attempts[0].id,ids.get(l.id));eq(l.attempts[0].assessment.score,100,'practical score '+l.id)}}
 const rubric=s=>[70,85,100][learners.indexOf(s)%3];
 const criteria=s=>Object.fromEntries(['accuracy','procedure','equipment','safety','records'].map(k=>[k,rubric(s)]));
 const review=s=>({studentId:s.id,attemptId:ids.get(s.id),decision:'approved',comment:'Synthetic R11 review',criteria:criteria(s)});
 await api(faculty[0],path('chem')+'/review',403,review(learners[15]));
 started=performance.now();await Promise.all(learners.map(s=>api(faculty.find(f=>f.lab===s.lab),path(s.lab)+'/review',200,review(s))));console.log('30 simultaneous faculty review requests ms='+Math.round(performance.now()-started));
 for(const f of faculty){let rows=[];for(let i=0;i<15;i++){rows=await preview(f);if(rows.length===15)break;await new Promise(r=>setTimeout(r,1000))}eq(rows.length,15);for(const r of rows){eq(r.id,ids.get(r.student));eq(Number(r.score),100);eq(Number(r.rubric),rubric(learners.find(s=>s.id===r.student)))}}
 for(const s of learners){const r=await api(s,path(s.lab)+'/report',200);eq(r.records.length,1);eq(r.records[0].attemptId,ids.get(s.id));eq(r.records[0].learnerId,s.id);eq(r.records[0].assessment.score,100)}
 fs.writeFileSync('/test/accepted-ids.json',JSON.stringify(Object.fromEntries(ids)),{mode:0o600});
 // Separate facilities allow parallel cohort slots; overlap in same cohort rejected.
 const now=Date.now()+3600000,starts=new Date(now).toISOString(),ends=new Date(now+1800000).toISOString();
 async function book(f,status){const r=await req('/institutional/schedule',{method:'POST',headers:{...f.headers,origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({cohort:cohorts[f.lab],starts,ends,csrf:f.csrf})});eq(r.status,status)}
 await Promise.all(faculty.map(f=>book(f,303)));await book(faculty[0],409);
 console.log('parallel facility schedule and duplicate overlap checked');
}else{
 const ids=JSON.parse(fs.readFileSync('/test/accepted-ids.json'));
 for(const f of faculty){eq((await preview(f)).length,15)}
 for(const s of learners){const r=await api(s,path(s.lab)+'/report',200);eq(r.records.length,1);eq(r.records[0].attemptId,ids[s.id]);eq(r.records[0].assessment.score,100)}
}
for(const s of [...learners,...faculty])await logout(s);
console.log('R3C11 '+phase+' PASS '+checks+' assertions');

