import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validatePreview} from './cale-contract.mjs';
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


const cohort='synthetic-chem-a',path='/institutional/cale-preview?cohort='+cohort;
const lecturer=await signIn('lecturer'),student=await signIn('student');
assert.equal((await req(path)).status,401);
assert.equal((await req(path,{headers:{cookie:student}})).status,403);
const response=await req(path,{headers:{cookie:lecturer}});assert.equal(response.status,200);
const preview=await response.json();
const out=validatePreview(preview,cohort);assert.equal(out.length,1);assert.equal(out[0].id,fs.readFileSync('/test/accepted-id','utf8'));
assert.equal((await req('/institutional/cale-preview?cohort=synthetic-phys-a',{headers:{cookie:lecturer}})).status,403);
assert.equal((await req(path+'&actor=synthetic-admin',{headers:{cookie:lecturer}})).status,400);
const formPage=await req('/institutional',{headers:{cookie:lecturer}});const csrf=(await formPage.text()).match(/name="csrf" value="([^"]+)"/)[1];
assert.equal((await req(path,{method:'POST',headers:{cookie:lecturer,origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf,cohort})})).status,405);
const bad=[
 x=>x.officialRecords=true,x=>x.synthetic=false,x=>x.data.readOnly=false,x=>x.data.schema='unknown',
 x=>x.data.records[0].cohort='synthetic-phys-a',x=>x.data.records[0].student='official-student',
 x=>x.data.records[0].score=101,x=>x.data.records[0].rubric=-1,x=>x.data.records[0].approvedAt='invalid',
 x=>x.data.records.push(x.data.records[0]),x=>x.data.records[0].officialGrade='A',x=>x.data.records[0].id='not-uuid'
];
for(const mutate of bad){const x=structuredClone(preview);mutate(x);assert.throws(()=>validatePreview(x,cohort));}
console.log('CALE_PREVIEW_CONTRACT_PASS 12 negative payload tests + live scoped access and preserved approved ID');
for(const sid of [student,lecturer]){
 const r=await req('/institutional',{headers:{cookie:sid}});const html=await r.text();
 const csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1];
 if(csrf)await req('/logout',{method:'POST',headers:{cookie:sid,origin,'content-type':'application/x-www-form-urlencoded','x-vsl-csrf':csrf},body:new URLSearchParams({csrf})});
}
