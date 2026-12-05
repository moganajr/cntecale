export const DEFAULT_RUBRIC=Object.freeze([
 Object.freeze({id:'accuracy',label:'Scientific accuracy',weight:30}),
 Object.freeze({id:'procedure',label:'Procedural competency',weight:25}),
 Object.freeze({id:'equipment',label:'Equipment handling',weight:15}),
 Object.freeze({id:'safety',label:'Laboratory safety',weight:15}),
 Object.freeze({id:'records',label:'Experimental records and interpretation',weight:15})
]);
const preset=(rows)=>rows.map(([label,weight],i)=>({id:'criterion-'+(i+1),label,weight}));
export function suggestedRubric(lab){
 if(['engineering','irrigation','training-engineering','training-tvet'].includes(lab))return preset([['Model assembly or setup',25],['Measurement and observation',25],['Procedure and handling',20],['Interpretation',20],['Orderly completion',10]]);
 if(['plant','training-medical'].includes(lab))return preset([['Observed feature identification',40],['Model handling',20],['Recorded evidence',25],['Interpretation or explanation',15]]);
 return DEFAULT_RUBRIC.map(r=>({...r}));
}
export function validateRubric(rows,threshold=null){
 if(!Array.isArray(rows)||!rows.length||rows.length>30)throw Error('Rubric requires 1–30 criteria');
 const normalized=rows.map(r=>{if(!r||typeof r.id!=='string'||!/^[a-z][a-z0-9-]{0,59}$/.test(r.id)||['constructor','prototype'].includes(r.id)||typeof r.label!=='string'||!r.label.trim()||r.label.length>120||!Number.isInteger(r.weight)||r.weight<1||r.weight>100)throw Error('Invalid criterion: set a label and whole-number weight from 1 to 100.');return {id:r.id,label:r.label.trim(),weight:r.weight}});
 if(new Set(normalized.map(r=>r.id)).size!==normalized.length||normalized.reduce((s,r)=>s+r.weight,0)!==100)throw Error('Rubric requires unique criteria totaling 100');
 if(threshold!==null&&(!Number.isInteger(threshold)||threshold<1||threshold>100))throw Error('Competency threshold must be a whole number from 1 to 100');
 return normalized;
}
