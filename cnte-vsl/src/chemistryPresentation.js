import {reagents} from './generalChemistry.js';

// Presentation-only transitions; all scientific actions and assessment remain
// owned by the existing chemistry model or the classroom examination server.
export const OPERATION_DURATION=Object.freeze({dissolve:1100,transfer:1050,mix:1200});
export function observedOperation(before,after){
 if(!before||!after)return null;
 if(!before.transferred&&after.transferred)return 'transfer';
 if(!before.mixed&&after.mixed)return 'mix';
 if(!before.dissolved&&after.dissolved)return 'dissolve';
 return null;
}
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export function presentationFrame(kind,elapsed){
 const duration=OPERATION_DURATION[kind];if(!duration)return null;
 const p=clamp(Number.isFinite(elapsed)?elapsed/duration:0,0,1),lift=Math.sin(Math.PI*p);
 return {progress:p,done:p>=1,lift,angle:p*Math.PI*6,stream:kind==='transfer'&&p>.28&&p<.75};
}
export function adjustMassDraft(value,delta){
 const current=Number.isFinite(value)?value:0;
 if(!Number.isFinite(delta)||Math.abs(delta)>.1)return Math.round(clamp(current,.001,50)*1000)/1000;
 return Math.round(clamp(current+delta,.001,50)*1000)/1000;
}
// Assumed independent standard uncertainties, supplied for illustration only.
// No random error is injected into the authoritative experiment or its grade.
export function concentrationUncertainty(record,{massU=.002,volumeU=.5}={}){
 if(!record||!Object.hasOwn(reagents,record.reagent)||!Number.isFinite(record.massG)||record.massG<=0||!Number.isFinite(record.volumeMl)||record.volumeMl<=0||![massU,volumeU].every(v=>Number.isFinite(v)&&v>=0))return null;
 const concentration=record.massG/reagents[record.reagent].molarMass/(record.volumeMl/1000);
 const relative=Math.hypot(massU/record.massG,volumeU/record.volumeMl);
 return {concentration,standardUncertainty:concentration*relative,relativePercent:relative*100,massU,volumeU};
}
