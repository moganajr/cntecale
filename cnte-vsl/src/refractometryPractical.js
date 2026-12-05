/** Illustrative sucrose optical-scale model; not a real-world calibration standard. */
export const REFRACTOMETRY_CASES=Object.freeze({
 'sucrose-a':Object.freeze({label:'Virtual sucrose solution A',readings:Object.freeze([1.3378,1.3382])}),
 'sucrose-b':Object.freeze({label:'Virtual sucrose solution B',readings:Object.freeze([1.3448,1.3452])}),
 'sucrose-c':Object.freeze({label:'Virtual sucrose solution C',readings:Object.freeze([1.3508,1.3512])})
});
export const REFRACTOMETRY_ASSIGNMENTS=Object.freeze(Object.entries(REFRACTOMETRY_CASES).map(([id,c])=>Object.freeze({id,prompt:'Calibrate the synthetic refractometer, compare two readings of '+c.label+' and estimate its sucrose concentration.'})));
export const newRefractometryRoom=(id='sucrose-a')=>{const c=REFRACTOMETRY_CASES[id];if(!Object.hasOwn(REFRACTOMETRY_CASES,id))throw Error('Unknown virtual sample');return {caseId:id,sampleLabel:c.label,ppe:false,zero:null,standard:null,loaded:false,readings:[],cleaned:0,reported:null,records:[],events:[]}};
const round=(n,d=4)=>Number(n.toFixed(d));
export function refractometryAnalysis(s){if(s.zero===null||s.standard===null||s.readings.length!==2)return null;const mean=(s.readings[0]+s.readings[1])/2,slope=(s.standard-s.zero)/10;return {mean:round(mean),concentration:round((mean-s.zero)/slope,2),halfRange:round(Math.abs(s.readings[1]-s.readings[0])/2/slope,2)}}
export function refractometryAction(s,id){
 const c=REFRACTOMETRY_CASES[s.caseId];if(!c||typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 const log=(ok,message)=>{s.events.push({action:id,accepted:ok,message});if(s.events.length>150)s.events.shift();return message};
 if(s.records.length)return log(false,'Observation is locked');
 if(id==='ppe'){s.ppe=true;return log(true,'Safety preparation complete')}
 if(!s.ppe)return log(false,'Prepare the virtual station first');
 if(id==='zero'){if(s.loaded||s.readings.length||s.standard!==null)return log(false,'Zero check unavailable');s.zero=1.333;return log(true,'Virtual blank reading saved')}
 if(id==='standard'){if(s.zero===null||s.loaded||s.readings.length)return log(false,'Blank check required');s.standard=1.343;return log(true,'Virtual 10% teaching standard reading saved')}
 if(id==='load'){if(s.standard===null||s.loaded||s.readings.length>=2||s.cleaned!==s.readings.length)return log(false,'Station unavailable');s.loaded=true;return log(true,'Virtual sample applied')}
 if(id==='measure'){if(!s.loaded||s.readings.length>=2||s.cleaned!==s.readings.length)return log(false,'Measurement unavailable');s.readings.push(c.readings[s.readings.length]);return log(true,'Virtual reading captured')}
 if(id==='clean'){if(!s.loaded||s.readings.length!==s.cleaned+1)return log(false,'Complete the current measurement');s.loaded=false;s.cleaned++;return log(true,'Virtual prism cleared')}
 if(id.startsWith('calculate:')){const m=/^calculate:(\d{1,2}(?:\.\d{1,2})?)$/.exec(id);if(!m)throw Error('Invalid calculation');const value=Number(m[1]);if(s.readings.length!==2||s.loaded||value>30)return log(false,'Complete both trials before reporting');s.reported=value;return log(true,'Concentration entered')}
 if(id==='record'){if(s.readings.length!==2||s.cleaned!==2||s.reported===null)return log(false,'Complete the record');s.records.push({sample:s.sampleLabel,blank:s.zero,standard:s.standard,readings:[...s.readings],reportedConcentration:s.reported,simulationOnly:true});return log(true,'Observation recorded')}
 throw Error('Unsupported virtual operation');
}
export function refractometryAssessment(s){const a=refractometryAnalysis(s),checks={safety:s.ppe,blank:s.zero!==null,standard:s.standard!==null,repeats:s.readings.length===2,cleanup:s.cleaned===2,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.concentration)<=.2};const weights={safety:10,blank:15,standard:15,repeats:25,cleanup:10,calculation:25};const score=Object.entries(weights).reduce((sum,[k,w])=>sum+(checks[k]?w:0),0);return {score,passed:score===100,checks}}
export function refractometryGuide(s){if(!s.ppe)return 'Prepare the virtual station.';if(s.zero===null)return 'Measure the blank.';if(s.standard===null)return 'Measure the 10% teaching standard.';if(s.loaded)return s.readings.length===s.cleaned?'Read the virtual scale.':'Clear the prism before repeating.';if(s.readings.length<2)return 'Apply the assigned virtual sample.';if(s.reported===null)return 'Estimate c (%) = 10 × (mean reading − blank) / (10% standard reading − blank); use both observed trials.';if(!s.records.length)return 'Save the observation.';return 'Compare your result with the illustrative uncertainty.'}
export function refractometryStudentState(s){const {sampleLabel,ppe,zero,standard,loaded,readings,cleaned,reported,records}=s;return {sampleLabel,ppe,zero,standard,loaded,readings,cleaned,reported,records}}
