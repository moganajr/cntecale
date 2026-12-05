/** Fictional ideal classroom spring measurements; not a real component design. */
export const SPRING_CASES=Object.freeze({'spring-a':20,'spring-b':30,'spring-c':40});
export const SPRING_ASSIGNMENTS=Object.freeze(Object.keys(SPRING_CASES).map(id=>Object.freeze({id,prompt:'Record the unloaded reference and three virtual force-extension observations, then estimate spring constant and the elastic energy at the final observation.'})));
const round=(v,d=4)=>Number(v.toFixed(d));
export function newSpringRoom(id='spring-a'){if(!Object.hasOwn(SPRING_CASES,id))throw Error('Unknown spring');return {caseId:id,ppe:false,mounted:false,zero:null,force:null,length:null,readings:[],cleared:0,reported:null,records:[]}}
export function springAnalysis(s){if(s.readings.length!==3)return null;const k=s.readings.reduce((n,r)=>n+r.extension*r.force,0)/s.readings.reduce((n,r)=>n+r.extension**2,0),last=s.readings.at(-1);return {constant:round(k,2),energy:round(.5*k*last.extension**2),simulationOnly:true}}
export function springAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Virtual spring mounted'}
 if(id==='zero'){if(!s.mounted||s.force!==null||s.readings.length)return 'Unloaded spring required';s.zero=.15;s.length=.15;return 'Unloaded reference captured'}
 if(/^force:(1|2|3)$/.test(id)){const f=Number(id.slice(6));if(s.zero===null||s.force!==null||s.cleared!==s.readings.length||f!==s.readings.length+1)return 'Select next virtual load';s.force=f;s.length=round(s.zero+f/SPRING_CASES[s.caseId]);return 'Virtual load attached'}
 if(id==='measure'){if(s.force===null||s.readings.length!==s.cleared)return 'Load unavailable or already captured';s.readings.push({force:s.force,length:s.length,extension:round(s.length-s.zero)});return 'Extension recorded'}
 if(id==='clean'){if(s.force===null||s.readings.length!==s.cleared+1)return 'Capture observation first';s.force=null;s.length=s.zero;s.cleared++;return 'Virtual load removed'}
 if(/^calculate:\d{1,2}(?:\.\d{1,2})?:\d(?:\.\d{1,4})?$/.test(id)){const [,k,e]=id.split(':').map(Number);if(s.cleared!==3||k>80||e>2)return 'Finish three observations';s.reported={k,e};return 'Estimates entered'}
 if(id==='record'){if(!s.reported||s.cleared!==3)return 'Complete notebook';s.records.push({simulationOnly:true,zero:s.zero,observations:s.readings.map(r=>({...r})),reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function springAssessment(s){const a=springAnalysis(s),r=s.reported,checks={safety:s.ppe,mount:s.mounted,zero:s.zero!==null,measure:s.readings.length===3,cleanup:s.cleared===3,constant:!!a&&s.records.length===1&&Math.abs(r.k-a.constant)<=.25,energy:!!a&&s.records.length===1&&Math.abs(r.e-a.energy)<=.005},weights={safety:10,mount:10,zero:10,measure:25,cleanup:10,constant:20,energy:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function springGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount virtual spring.';if(s.zero===null)return 'Record unloaded reference.';if(s.force!==null)return s.readings.length===s.cleared?'Capture extension.':'Remove virtual load.';if(s.readings.length<3)return 'Attach next virtual load.';if(!s.reported)return 'Fit force versus extension through the origin; use the slope k and E = ½kx² for the final observation.';return 'Save observation.'}
export function springStudentState(s){const {caseId,...visible}=s;return visible}
