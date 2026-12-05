/** Provider-independent authorization foundation. No pilot credential is an institutional identity. */
const ROLES=Object.freeze(['student','lecturer','department-head','quality-assurance','administrator']);
const roleSet=new Set(ROLES),verifiedPrincipals=new WeakSet();
const validId=value=>typeof value==='string'&&value.length>0&&value.length<=128&&value.trim()===value;
const list=value=>Array.isArray(value)&&value.length<=500&&value.every(validId);
export const INSTITUTIONAL_ROLES=ROLES;
export function accessMode(env=process.env){
 const mode=env.VSL_ACCESS_MODE??'pilot';
 if(mode==='pilot')return Object.freeze({mode:'pilot',institutionalIdentity:false,officialRecords:false});
 if(mode==='institutional')throw Error('Institutional access is not enabled: verified identity provider and enrollment adapter are required.');
 throw Error('Unsupported VSL_ACCESS_MODE');
}
/** Only call with a principal provided by a trusted server-side verifier.
 * The identity provider adapter, not a browser or pilot room, owns these fields.
 */
export function normalizeVerifiedPrincipal(raw,now=Date.now()){
 if(!raw||!validId(raw.subject)||!validId(raw.tenantId)||!validId(raw.issuer)||!Number.isSafeInteger(raw.expiresAt)||raw.expiresAt<=now||!Array.isArray(raw.grants)||!raw.grants.length||raw.grants.length>100)throw Error('Invalid or expired institutional principal');
 const grants=raw.grants.map(g=>{
  if(!g||!roleSet.has(g.role)||!list(g.departmentIds)||!list(g.courseIds))throw Error('Invalid institutional grant');
  return Object.freeze({role:g.role,departmentIds:Object.freeze([...new Set(g.departmentIds)]),courseIds:Object.freeze([...new Set(g.courseIds)])});
 });
 const principal=Object.freeze({subject:raw.subject,tenantId:raw.tenantId,issuer:raw.issuer,expiresAt:raw.expiresAt,grants:Object.freeze(grants)});verifiedPrincipals.add(principal);return principal;
}
const own=(p,r)=>validId(r.studentSubject)&&r.studentSubject===p.subject;
const course=(g,r)=>validId(r.courseId)&&g.courseIds.includes(r.courseId);
const dept=(g,r)=>validId(r.departmentId)&&g.departmentIds.includes(r.departmentId);
/** Resource scope is resolved by a trusted repository, never the request body. */
export function permits(principal,action,resource,now=Date.now()){
 if(!principal||!verifiedPrincipals.has(principal)||!resource||!validId(resource.tenantId)||principal.tenantId!==resource.tenantId||principal.expiresAt<=now||!Array.isArray(principal.grants))return false;
 return principal.grants.some(g=>{
  switch(g.role){
   case 'student':return ['classroom.join','attempt.start','attempt.action','attempt.submit','attempt.read-own','record.read-own'].includes(action)&&own(principal,resource)&&course(g,resource);
   case 'lecturer':return ['classroom.create','classroom.manage','attempt.review','attempt.read-course','record.read-course'].includes(action)&&course(g,resource);
   case 'department-head':return ['quality.read-department','record.read-department'].includes(action)&&dept(g,resource);
   case 'quality-assurance':return ['quality.read-institution','quality.read-department'].includes(action);
   case 'administrator':return ['access.manage','configuration.manage','audit.read'].includes(action);
   default:return false;
  }
 });
}

/** Adapter seam for a future verified provider. Authentication and authorization
 * data are intentionally separate; identity claims never supply course grants.
 * A configured verifier must validate credentials against the authoritative
 * provider before returning the canonical subject, issuer, tenant and expiry.
 */
export function createInstitutionalResolver({verifyIdentity,loadGrants,issuer,tenantId,clock=Date.now}={}){
 if(typeof verifyIdentity!=='function'||typeof loadGrants!=='function'||!validId(issuer)||!validId(tenantId))throw Error('Institutional provider and grant source required');
 return async function resolve(credential){
  try{
   const verified=await verifyIdentity(credential);
   if(!verified||verified.issuer!==issuer||verified.tenantId!==tenantId||!validId(verified.subject)||!Number.isSafeInteger(verified.expiresAt)||verified.expiresAt<=clock())return null;
   const grants=await loadGrants({issuer,tenantId,subject:verified.subject});
   return normalizeVerifiedPrincipal({issuer,tenantId,subject:verified.subject,expiresAt:verified.expiresAt,grants},clock());
  }catch{return null}
 };
}
