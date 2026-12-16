import assert from 'node:assert/strict';
import fs from 'node:fs';
const {passwords}=JSON.parse(fs.readFileSync('/test/creds-new.json'));
const issuer='http://127.0.0.1:15556/dex',origin='https://127.0.0.1:18083';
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
let checks=0;
const eq=(a,b)=>{assert.equal(a,b);checks++};const ok=a=>{assert.ok(a);checks++};
const lab='/api/pilot/labs/synthetic-chemistry/exam';
const inst='/institutional';
async function dashboard(role){
 const sid=await signIn(role),headers={cookie:sid};
 eq((await req('/',{headers})).status,303);
 const page=await req(inst,{headers});eq(page.status,200);
 const html=await page.text();ok(html.includes('Institutional laboratory management'));ok(html.includes('synthetic-chem-a'));
 if(role==='student'||role==='lecturer'){ok(!html.includes('synthetic-chem-b'));ok(!html.includes('synthetic-phys-a'))}
 if(role==='head'){ok(html.includes('synthetic-chem-b'));ok(!html.includes('synthetic-phys-a'))}
 if(role==='qa'||role==='admin'){ok(html.includes('synthetic-phys-a'))}
 const csrf=html.match(/name="csrf" value="([^"]+)"/)[1];
 return {headers,csrf,html};
}
async function request(s,p,status,data,form=false){
 const response=await req(p,{method:data===undefined?'GET':'POST',headers:{...s.headers,...(data===undefined?{}:{origin,'content-type':form?'application/x-www-form-urlencoded':'application/json','x-vsl-csrf':s.csrf})},body:data===undefined?undefined:form?new URLSearchParams({...data,csrf:s.csrf}):JSON.stringify(data)});
 eq(response.status,status);if(response.headers.get('content-type')?.includes('application/json'))return response.json();
}
async function logout(s){await request(s,'/logout',303,{},true);await request(s,inst,401)}
eq((await req(inst)).status,401);
const lecturer=await dashboard('lecturer'),student=await dashboard('student');
if(phase==='examine'){
 await request(lecturer,lab,201,{mode:'examination',durationMinutes:15,attemptLimit:1});
 await request(student,lab+'/start',201,{});
 for(const actionId of ['ppe','calibrate:50','container','tare','weigh:NaCl:0.584','dissolve','transfer','deliver:20','deliver:20','deliver:20','deliver:20','meniscus:100:true','fill','mix','record'])await request(student,lab+'/action',200,{actionId});
 const submitted=await request(student,lab+'/submit',200,{});eq(submitted.attempt.status,'submitted');ok(!Object.hasOwn(submitted.attempt,'assessment'));
 const preview=inst+'/cale-preview?cohort=synthetic-chem-a';
 eq((await request(lecturer,preview,200)).data.records.length,0);
 const attempt=(await request(lecturer,lab,200)).learners[0].attempts[0];eq(attempt.assessment.score,100);
 await request(lecturer,lab+'/review',200,{studentId:'synthetic-student-a',attemptId:attempt.id,decision:'approved',comment:'Synthetic R8 approval',criteria:{accuracy:100,procedure:100,equipment:100,safety:100,records:100}});
 let result;
 for(let i=0;i<15;i++){result=(await request(lecturer,preview,200)).data.records;if(result.length)break;await new Promise(r=>setTimeout(r,1000));}
 eq(result.length,1);eq(result[0].id,attempt.id);eq(Number(result[0].score),100);
 fs.writeFileSync('/test/accepted-id',attempt.id,{mode:0o600});
 console.log('PASS automatic authenticated sync, no manual import');
 const roles=[student,lecturer,await dashboard('head'),await dashboard('qa'),await dashboard('admin')];
 const start=Date.now();for(let batch=0;batch<5;batch++){const statuses=await Promise.all(Array.from({length:20},(_,i)=>req(inst,{headers:roles[i%5].headers}).then(async r=>{await r.text();return r.status})));for(const status of statuses)eq(status,200);}
 console.log('PASS 100 dashboard reads, max 20 concurrent, '+(Date.now()-start)+' ms');
 for(const s of roles)await logout(s);
}else{
 const eid=fs.readFileSync('/test/accepted-id','utf8');
 const rec=(await request(student,lab+'/report',200)).records[0];eq(rec.attemptId,eid);eq(rec.review.decision,'approved');
 const preview=(await request(lecturer,inst+'/cale-preview?cohort=synthetic-chem-a',200)).data.records;eq(preview.length,1);eq(preview[0].id,eid);eq(Number(preview[0].score),100);
 await logout(student);await logout(lecturer);
}
console.log('R3C8 '+phase+' PASS '+checks+' assertions');
