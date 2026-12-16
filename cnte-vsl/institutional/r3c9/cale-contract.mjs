// Preview-only contract: never writes official academic records or contacts an external CALE service.
const league=/^synthetic-[a-z0-9-]{1,100}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===keys.slice().sort().join(',');
const score=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
export function validatePreview(x,cohort){
 if(!league.test(cohort)||!exact(x,['status','synthetic','officialRecords','data'])||x.status!==200||x.synthetic!==true||x.officialRecords!==false)throw Error('Not successful synthetic-only response');
 const p=x.data;
 if(!exact(p,['schema','readOnly','records'])||p.schema!=='cnte-vsl-cale-preview/v1'||p.readOnly!==true||!Array.isArray(p.records)||p.records.length>1000)throw Error('Invalid read-only contract');
 const ids=new Set();
 for(const r of p.records){
  if(!exact(r,['id','cohort','student','score','rubric','approvedAt'])||!uuid.test(r.id)||ids.has(r.id)||r.cohort!==cohort||!league.test(r.student)||!score(r.score)||!(r.rubric===null||score(r.rubric))||typeof r.approvedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:\d\d)$/.test(r.approvedAt)||!Number.isFinite(Date.parse(r.approvedAt)))throw Error('Invalid or unscoped approved evidence');
  ids.add(r.id);
 }
 return p.records;
}
