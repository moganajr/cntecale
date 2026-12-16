/** R3C.4 synthetic-only gateway. Uses the real VSL examination service in memory.
 * Separate process: no live room, store, user, official enrollment or record binding.
 * The browser cannot provide a room token or override the verified subject.
 */
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createSyntheticPilotResolver,PILOT_TENANT} from './syntheticPilotAuthority.js';
import {permits} from './institutionalAccess.js';
import {createLiveExamService} from './liveExamService.js';

const fixtureCourses=Object.freeze([
 Object.freeze({id:'synthetic-chemistry',departmentId:'synthetic-chemistry-department',lab:'quantitative-chemistry',teacher:'synthetic-lecturer-a',student:'synthetic-student-a'}),
 Object.freeze({id:'synthetic-physics',departmentId:'synthetic-physics-department',lab:'physics',teacher:'synthetic-lecturer-b',student:'synthetic-student-b'})
]);
const secret=()=>randomBytes(32).toString('base64url');
const maxAudit=1000;
const paths={
 'GET:':'read','GET:report':'report','POST:':'configure','POST:start':'attempt.start',
 'POST:action':'attempt.action','POST:submit':'attempt.submit','POST:review':'attempt.review',
 'POST:accommodation':'accommodation'
};
const bodyFields={
 configure:['mode','durationMinutes','attemptLimit','rubric','rubricThreshold'],
 'attempt.start':[],'attempt.action':['actionId','text'],'attempt.submit':[],
 'attempt.review':['studentId','attemptId','decision','comment','criteria'],accommodation:['studentId','extraMinutes']
};
const trustedResource=(c,subject)=>({tenantId:PILOT_TENANT,courseId:c.id,departmentId:c.departmentId,studentSubject:subject});
const envelope=data=>({synthetic:true,officialRecords:false,...data});
function boundedBody(req){
 return new Promise((resolve,reject)=>{
  if(req.headers['content-type']?.split(';')[0]!=='application/json'){reject(Error('JSON required'));return;}
  let bytes=0,parts=[],failed=false;
  req.on('data',chunk=>{bytes+=chunk.length;if(bytes>8192){if(!failed){failed=true;reject(Error('Body too large'));}parts=[];}else if(!failed)parts.push(chunk);});
  req.on('error',reject);req.on('end',()=>{if(failed)return;try{const value=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!value||Object.getPrototypeOf(value)!==Object.prototype)throw Error('Object required');resolve(value);}catch{reject(Error('Invalid JSON object'));}});
 });
}
export function createSyntheticLabGateway({publicKey,clock=Date.now,credentialActive=null,persistence=null}={}){
 const baseResolve=createSyntheticPilotResolver({publicKey,clock}),revoked=new Set(persistence?.revocations()??[]),audit=[];
 let storageFault=false,queue=Promise.resolve(),queued=0;
 const enqueue=fn=>{const work=queue.then(fn);queue=work.catch(()=>{});return work;};
 const active=credential=>credentialActive===null||credentialActive(credential)===true;
 const resolve=async credential=>{if(!active(credential))return null;const principal=await baseResolve(credential);return active(credential)?principal:null;};
 const courses=new Map(),rooms=new Map();
 for(const c of fixtureCourses){
  const room={code:persistence?(c.id==='synthetic-chemistry'?'C5010001':'C5010002'):randomBytes(4).toString('hex').toUpperCase(),created:persistence?persistence.createdAt():clock(),teacherName:c.teacher,teacherToken:secret(),mode:'spatial',spatialLab:c.lab,learners:new Map([[c.student,{name:c.student,token:secret()}]])};
  if(rooms.has(room.code))throw Error('Duplicate test room');
  rooms.set(room.code,room);courses.set(c.id,{...c,room});
 }
 const exam=createLiveExamService({getRoom:id=>rooms.get(id),clock,store:persistence});
 function record(subject,operation,scope,status){
  const event={at:clock(),subject:subject??null,operation,scope,status};
  if(persistence){persistence.record(event);return;}
  audit.push(event);
  if(audit.length>maxAudit)audit.shift();
 }
 function call(c,operation,method,body,teacher){
  const token=teacher?c.room.teacherToken:c.room.learners.get(c.student).token;
  const req={method,headers:{authorization:'Bearer '+token}};
  const path='/api/rooms/'+c.room.code+'/exam'+(operation?'/'+operation:'');
  return new Promise((resolve,reject)=>{
   exam.handle(req,null,path,async()=>body,(_res,status,data)=>resolve({status,data})).then(handled=>{if(!handled)reject(Error('Unexpected examination route'));},reject);
  });
 }
 function aggregate(view){
  const counts={configured:view.configured===false?0:1,active:0,submitted:0,approved:0,returned:0,totalAttempts:0};
  for(const l of view.learners??[])for(const a of l.attempts??[]){
   counts.totalAttempts++;
   if(a.status==='reviewed'&&a.review?.decision==='approved')counts.approved++;
   else if(a.status==='reviewed'&&a.review?.decision==='returned')counts.returned++;
   else if(a.status==='active')counts.active++;
   else if(a.status==='submitted')counts.submitted++;
  }
  return counts;
 }
 async function handleRequest(req,res){
  let subject=null,op='request',scope=null;
  const write=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(envelope(data)));};
  const send=(status,data)=>{try{record(subject,op,scope,status);if(persistence)persistence.commit();}catch{storageFault=true;persistence?.abort();return write(503,{error:'Evidence persistence unavailable'});}return write(status,data);};
  if(storageFault)return write(503,{error:'Evidence persistence unavailable'});
  try{
   persistence?.begin();
   if(req.socket.remoteAddress!=='127.0.0.1')return send(403,{error:'Loopback only'});
   if(!['GET','POST'].includes(req.method))return send(405,{error:'Unsupported method'});
   const url=new URL(req.url,'http://127.0.0.1');
   if(url.search)return send(400,{error:'Query overrides not accepted'});
   const auth=req.headers.authorization;
   const credential=typeof auth==='string'&&auth.startsWith('Bearer ')?auth.slice(7):null;
   let principal=await resolve(credential);
   if(!principal||revoked.has(principal.subject))return send(401,{error:'Verified synthetic identity required'});
   subject=principal.subject;
   const match=url.pathname.match(/^\/api\/pilot\/labs\/([a-z-]+)\/exam(?:\/(start|action|submit|review|accommodation|report))?$/);
   if(match){
    const c=courses.get(match[1]),operation=match[2]??'';
    scope=c?.id??'unknown';op=paths[req.method+':'+operation]??'unsupported';
    if(!c)return send(404,{error:'Unknown synthetic course'});
    if(op==='unsupported')return send(405,{error:'Unsupported examination operation'});
    const isTeacher=subject===c.teacher,isStudent=subject===c.student;
    const action=op==='read'?(isTeacher?'attempt.read-course':'attempt.read-own'):op==='report'?(isTeacher?'record.read-course':'record.read-own'):op==='configure'||op==='accommodation'?'classroom.manage':op;
    const resource=trustedResource(c,c.student);
    if((!isTeacher&&!isStudent)||!permits(principal,action,resource,clock()))return send(403,{error:'Course or role not authorized'});
    let body={};
    if(req.method==='POST'){
     try{body=await boundedBody(req);}catch{return send(400,{error:'Invalid JSON request'});}
     if(Object.keys(body).some(k=>!(bodyFields[op]??[]).includes(k)))return send(400,{error:'Unrecognized or identity override field'});
     if((op==='attempt.review'||op==='accommodation')&&body.studentId!==c.student)return send(403,{error:'Student not assigned to course'});
     if(op==='configure'&&body.mode!=='examination')return send(400,{error:'Timed examination only'});
     // A token or grant may expire or be revoked during body ingestion.
     principal=await resolve(credential);
     if(!principal||revoked.has(principal.subject)||principal.subject!==subject||!permits(principal,action,resource,clock()))return send(401,{error:'Identity no longer authorized'});
    }
    const result=await call(c,operation,req.method,body,isTeacher);
    // Existing service enforces own attempts, hidden feedback, approval and scope.
    // Every response remains explicitly synthetic. Internal room tokens never leave this process.
    if(!active(credential))return send(401,{error:'Identity no longer authorized'});
    return send(result.status,result.data);
   }
   const dept=url.pathname.match(/^\/api\/pilot\/quality\/department\/([a-z-]+)$/);
   if(dept||url.pathname==='/api/pilot/quality/institution'){
    op=dept?'quality.read-department':'quality.read-institution';scope=dept?dept[1]:'synthetic-institution';
    if(req.method!=='GET')return send(405,{error:'Read only'});
    if(!permits(principal,op,{tenantId:PILOT_TENANT,departmentId:dept?.[1]},clock()))return send(403,{error:'Quality scope not authorized'});
    const selected=[...courses.values()].filter(c=>!dept||c.departmentId===dept[1]);
    if(!selected.length)return send(404,{error:'Unknown department'});
    const counts={configured:0,active:0,submitted:0,approved:0,returned:0,totalAttempts:0};
    for(const c of selected){
     const result=await call(c,'','GET',{},true);
     if(result.status!==200)return send(503,{error:'Quality summary unavailable'});
     const value=aggregate(result.data);for(const k of Object.keys(counts))counts[k]+=value[k];
    }
    if(!active(credential)||revoked.has(subject)||!permits(principal,op,{tenantId:PILOT_TENANT,departmentId:dept?.[1]},clock()))return send(401,{error:'Identity no longer authorized'});
    return send(200,{scope,counts});
   }
   if(url.pathname==='/api/pilot/audit'){
    op='audit.read';scope='synthetic-institution';
    if(req.method!=='GET')return send(405,{error:'Read only'});
    if(!permits(principal,'audit.read',{tenantId:PILOT_TENANT},clock()))return send(403,{error:'Audit scope not authorized'});
    return send(200,{events:persistence?persistence.audit():audit.map(a=>({...a})),retention:persistence?'durable bounded audit':'last 1000 in process'});
   }
   return send(404,{error:'Unknown synthetic endpoint'});
  }catch{return send(500,{error:'Synthetic laboratory request failed'});}
 }
 const server=http.createServer((req,res)=>{
  if(!persistence){void handleRequest(req,res);return;}
  if(queued>=16){res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(envelope({error:'Evidence queue busy'})));return;}
  queued++;enqueue(()=>handleRequest(req,res)).finally(()=>queued--);
 });
 server.requestTimeout=10000;server.headersTimeout=10000;
 const timer=setInterval(()=>{if(!persistence){exam.tick();return;}if(storageFault||queued)return;enqueue(()=>{if(storageFault)return;try{persistence.begin();exam.tick();persistence.commit();}catch{storageFault=true;persistence.abort();}});},250);timer.unref();
 server.once('close',()=>{clearInterval(timer);if(persistence)enqueue(()=>persistence.close());});
 // Operator-only revocation and backup; no HTTP identity management or backup route.
 function revokeSubject(subject){if(!persistence)return revoked.add(subject);return enqueue(()=>{if(storageFault)throw Error('Evidence persistence unavailable');try{persistence.begin();persistence.revoke(subject);record(subject,'identity.revoke','synthetic-institution',200);persistence.commit();revoked.add(subject);}catch(e){storageFault=true;persistence.abort();throw e;}});}
 function auditSession(subject,operation,status){
  if(!['session.login','session.logout','session.denied'].includes(operation))throw Error('Unknown session event');
  if(!persistence){record(subject,operation,'synthetic-institution',status);return;}
  return enqueue(()=>{if(storageFault)throw Error('Evidence persistence unavailable');try{persistence.begin();record(subject,operation,'synthetic-institution',status);persistence.commit();}catch(e){storageFault=true;persistence.abort();throw e;}});
 }
 return Object.freeze({server,revokeSubject,auditSession,...(persistence?{backup:destination=>enqueue(()=>persistence.backup(destination)),drain:()=>queue}:{})});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.VSL_SYNTHETIC_LAB_GATE!=='R3C4_LOCAL_ONLY'||!process.env.VSL_SYNTHETIC_PUBLIC_KEY_FILE)throw Error('Explicit synthetic laboratory gate and public key file required');
 if(process.env.VSL_ACCESS_MODE&&process.env.VSL_ACCESS_MODE!=='pilot')throw Error('Institutional mode remains disabled');
 const port=Number(process.env.VSL_SYNTHETIC_PORT||18082);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid synthetic port');
 const {server}=createSyntheticLabGateway({publicKey:readFileSync(process.env.VSL_SYNTHETIC_PUBLIC_KEY_FILE)});
 server.listen(port,'127.0.0.1',()=>console.log('Synthetic laboratory gateway listening on loopback'));
}
