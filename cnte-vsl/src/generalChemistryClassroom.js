import {newChemistry,chemistryAction,assessSolution} from './generalChemistry.js';
import {newVolumeStation,addVolume,readVolume,finalizeVolume} from './generalChemistryVolume.js';
export const quantitativeTarget=Object.freeze({reagent:'NaCl',molarity:.1,volumeMl:100});
export function newQuantitativeRoom(){return {...newChemistry(),volumetric:newVolumeStation()};}
export const quantitativeAssessment=s=>assessSolution(s,quantitativeTarget);
export function quantitativeAction(s,id){
 const v=s.volumetric;let result;
 const log=(accepted,message)=>{s.events.push({kind:id,accepted,message});return {ok:accepted,message}};
 if(typeof id!=='string'||id.length>80)throw Error('Invalid quantitative action');
 if(!s.ppe&&id!=='ppe')result=log(false,'Complete safety preparation first');
 else if(id.startsWith('deliver:')){const amount=Number(id.slice(8));result=log(s.transferred&&!s.volumeMl&&v.ml<=100.5&&addVolume(v,amount),'Solvent delivery requested');}
 else if(id.startsWith('meniscus:')){const m=/^meniscus:(\d{1,3}(?:\.\d)?):(true|false)$/.exec(id);if(!m)throw Error('Invalid meniscus action');const ok=s.transferred&&!s.volumeMl&&readVolume(v,Number(m[1]),m[2]==='true');result=log(ok,ok?'Meniscus observation accepted':'Meniscus observation rejected');}
 else if(id==='fill'){const value=finalizeVolume(v);result=value===null?log(false,'Final volume verification required'):chemistryAction(s,{kind:'fill',value});if(result.ok)v.locked=true;}
 else if(id.startsWith('calibrate:'))result=chemistryAction(s,{kind:'calibrate',value:Number(id.slice(10))});
 else if(id.startsWith('weigh:')){const m=/^weigh:(NaCl|sucrose):(\d{1,2}(?:\.\d{1,3})?)$/.exec(id);if(!m)throw Error('Invalid weighing action');result=chemistryAction(s,{kind:'weigh',reagent:m[1],value:Number(m[2])});}
 else if(['ppe','container','tare','dissolve','transfer','mix','record'].includes(id))result=chemistryAction(s,{kind:id,value:id==='ppe'?true:undefined});
 else throw Error('Unsupported quantitative action');
 if(s.events.length>150)s.events.splice(0,s.events.length-150);
 return result.message;
}
