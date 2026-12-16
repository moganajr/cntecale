/** R3C.3 test-only authority: not CNTE SSO or an institutional identity provider.
 * Tokens are issued outside the application, signed with an ephemeral test key.
 * No room token, production record, or browser-supplied role is accepted here.
 */
import {createPublicKey, verify} from 'node:crypto';
import {createInstitutionalResolver, permits} from './institutionalAccess.js';

export const PILOT_ISSUER='cnte-vsl-r3c3-synthetic-authority';
export const PILOT_TENANT='ciu-vsl-synthetic-only';
export const PILOT_AUDIENCE='cnte-vsl-r3c3-loopback';
export const MAX_TOKEN_AGE_MS=5*60*1000;
const grants={
 'synthetic-student-a':[{role:'student',departmentIds:[],courseIds:['synthetic-chemistry']}],
 'synthetic-student-b':[{role:'student',departmentIds:[],courseIds:['synthetic-physics']}],
 'synthetic-lecturer-a':[{role:'lecturer',departmentIds:[],courseIds:['synthetic-chemistry']}],
 'synthetic-lecturer-b':[{role:'lecturer',departmentIds:[],courseIds:['synthetic-physics']}],
 'synthetic-head':[{role:'department-head',departmentIds:['synthetic-chemistry-department'],courseIds:[]}],
 'synthetic-qa':[{role:'quality-assurance',departmentIds:[],courseIds:[]}],
 'synthetic-admin':[{role:'administrator',departmentIds:[],courseIds:[]}]
};
const fields=['aud','exp','iat','iss','sub','tenant'];
function decode(segment){
 if(!/^[A-Za-z0-9_-]+$/.test(segment))throw Error('Invalid encoding');
 const bytes=Buffer.from(segment,'base64url');
 if(bytes.toString('base64url')!==segment)throw Error('Invalid encoding');
 return bytes;
}
export function createSyntheticPilotResolver({publicKey,clock=Date.now}={}){
 if(!publicKey)throw Error('Synthetic pilot verification key required');
 const key=publicKey.type==='public'?publicKey:createPublicKey(publicKey);
 if(key.asymmetricKeyType!=='ed25519')throw Error('Synthetic pilot requires Ed25519 verification key');
 const verifyIdentity=async credential=>{
  if(typeof credential!=='string'||credential.length>2048)return null;
  const parts=credential.split('.');
  if(parts.length!==2)return null;
  const [encoded,encodedSignature]=parts;
  const signature=decode(encodedSignature);
  if(signature.length!==64||!verify(null,Buffer.from(encoded,'ascii'),key,signature))return null;
  const claims=JSON.parse(decode(encoded).toString('utf8'));
  if(!claims||Object.getPrototypeOf(claims)!==Object.prototype||![JSON.stringify(fields),JSON.stringify([...fields,'jti'].sort())].includes(JSON.stringify(Object.keys(claims).sort())))return null;
  const now=clock();
  if((Object.hasOwn(claims,'jti')&&(typeof claims.jti!=='string'||! /^[A-Za-z0-9_-]{22}$/.test(claims.jti)))||claims.iss!==PILOT_ISSUER||claims.aud!==PILOT_AUDIENCE||claims.tenant!==PILOT_TENANT||
     typeof claims.sub!=='string'||!Object.hasOwn(grants,claims.sub)||
     !Number.isSafeInteger(claims.iat)||!Number.isSafeInteger(claims.exp)||claims.iat>now||
     claims.exp<=now||claims.exp<=claims.iat||claims.exp-claims.iat>MAX_TOKEN_AGE_MS)return null;
  return {issuer:PILOT_ISSUER,tenantId:PILOT_TENANT,subject:claims.sub,expiresAt:claims.exp};
 };
 return createInstitutionalResolver({verifyIdentity,loadGrants:async({subject})=>Object.hasOwn(grants,subject)?grants[subject]:[],issuer:PILOT_ISSUER,tenantId:PILOT_TENANT,clock});
}

// Synthetic demonstration data only. Never map these rows to existing room data or CALE.
const fixtures=Object.freeze([
 Object.freeze({studentSubject:'synthetic-student-a',courseId:'synthetic-chemistry',departmentId:'synthetic-chemistry-department',status:'approved',score:100}),
 Object.freeze({studentSubject:'synthetic-student-b',courseId:'synthetic-physics',departmentId:'synthetic-physics-department',status:'approved',score:85}),
 Object.freeze({studentSubject:'synthetic-student-a',courseId:'synthetic-chemistry',departmentId:'synthetic-chemistry-department',status:'submitted',score:null})
]);
const courseIds=new Set(fixtures.map(r=>r.courseId)),departmentIds=new Set(fixtures.map(r=>r.departmentId));
const resource=r=>({tenantId:PILOT_TENANT,...r});
const approved=fixtures.filter(r=>r.status==='approved');
function counts(rows){return {approved:rows.filter(r=>r.status==='approved').length,submitted:rows.filter(r=>r.status==='submitted').length,total:rows.length};}
function denied(){return {status:403,body:{error:'Access denied',synthetic:true}};}
function ok(body){return {status:200,body:{synthetic:true,officialRecords:false,...body}};}
export function createSyntheticPilotReadModel({clock=Date.now}={}){
 return function read(principal,pathname){
  const now=clock();
  const authenticated=principal&&(fixtures.some(r=>['record.read-own','record.read-course','quality.read-department'].some(action=>permits(principal,action,resource(r),now)))||permits(principal,'access.manage',resource({}),now));
  if(!authenticated)return {status:401,body:{error:'Verified synthetic credential required',synthetic:true}};
  // No caller-supplied role, tenant, record owner or grant determines scope.
  if(pathname==='/api/pilot/identity')return ok({subject:principal.subject,tenant:principal.tenantId,roles:principal.grants.map(g=>g.role),expiresAt:principal.expiresAt});
  if(pathname==='/api/pilot/evidence/own'){
   const rows=approved.filter(r=>permits(principal,'record.read-own',resource(r),now));
   if(!fixtures.some(r=>permits(principal,'record.read-own',resource(r),now)))return denied();
   return ok({records:rows.map(r=>({...r}))});
  }
  const course=pathname.match(/^\/api\/pilot\/evidence\/course\/([a-z-]+)$/);
  if(course){
   if(!courseIds.has(course[1])||!permits(principal,'record.read-course',resource({courseId:course[1]}),now))return denied();
   return ok({records:approved.filter(r=>r.courseId===course[1]).map(r=>({...r}))});
  }
  const dept=pathname.match(/^\/api\/pilot\/quality\/department\/([a-z-]+)$/);
  if(dept){
   if(!departmentIds.has(dept[1])||!permits(principal,'quality.read-department',resource({departmentId:dept[1]}),now))return denied();
   return ok({departmentId:dept[1],counts:counts(fixtures.filter(r=>r.departmentId===dept[1]))});
  }
  if(pathname==='/api/pilot/quality/institution'){
   if(!permits(principal,'quality.read-institution',resource({}),now))return denied();
   return ok({counts:counts(fixtures)});
  }
  // Admin sees capability metadata only, and cannot read or change learner evidence.
  if(pathname==='/api/pilot/access'){
   if(!permits(principal,'access.manage',resource({}),now))return denied();
   return ok({mode:'synthetic-read-only',grantManagement:false,officialIntegration:false});
  }
  return {status:404,body:{error:'Unknown pilot endpoint',synthetic:true}};
 };
}
