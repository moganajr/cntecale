/** Ideal classroom induction simulation; fictional low-voltage readings, no hardware design. */
export const INDUCTION_CASES=Object.freeze({'coil-a':2,'coil-b':3,'coil-c':4});
export const INDUCTION_ASSIGNMENTS=Object.freeze(Object.keys(INDUCTION_CASES).map(id=>Object.freeze({id,prompt:'Compare three virtual magnet passages: slow forward, fast forward and fast reverse. Record signed voltage and estimate flux-linkage change magnitude.'})));
const round=(v,d=3)=>Number(v.toFixed(d));
const trials=Object.freeze(['slow','fast','reverse']);
export function newInductionRoom(id='coil-a'){if(!Object.hasOwn(INDUCTION_CASES,id))throw Error('Unknown virtual coil');return {caseId:id,ppe:false,mounted:false,zero:null,mode:null,run:null,readings:[],reported:null,records:[]}}
export function inductionAnalysis(s){if(s.readings.length!==3)return null;const estimates=s.readings.map(r=>Math.abs(r.voltage*r.duration));return {linkage:round(estimates.reduce((n,v)=>n+v,0)/3),halfRange:round((Math.max(...estimates)-Math.min(...estimates))/2),simulationOnly:true}}
export function inductionAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Virtual coil mounted'}
 if(id==='zero'){if(!s.mounted||s.readings.length||s.run)return 'Zero check unavailable';s.zero=0;return 'Stationary reference recorded'}
 if(/^mode:(slow|fast|reverse)$/.test(id)){const mode=id.slice(5);if(s.zero===null||s.run||mode!==trials[s.readings.length])return 'Select next virtual passage';s.mode=mode;return 'Passage selected'}
 if(id==='release'){if(!s.mode||s.run||s.readings.length>=3||s.mode!==trials[s.readings.length])return 'Select passage first';const duration=s.mode==='slow'?1:.5,sign=s.mode==='reverse'?1:-1,voltage=round(sign*INDUCTION_CASES[s.caseId]/duration);s.run={mode:s.mode,duration,voltage};return 'Synthetic average voltage available'}
 if(id==='measure'){if(!s.run)return 'Move virtual magnet first';s.readings.push({...s.run});s.run=null;s.mode=null;return 'Observation captured'}
 if(/^calculate:\d(?:\.\d{1,3})?$/.test(id)){const v=Number(id.slice(10));if(s.readings.length!==3||v>10)return 'Complete three observations';s.reported=v;return 'Estimate entered'}
 if(id==='record'){if(s.reported===null||s.readings.length!==3)return 'Complete notebook';s.records.push({simulationOnly:true,stationaryVoltage:s.zero,observations:s.readings.map(r=>({...r})),reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function inductionAssessment(s){const a=inductionAnalysis(s),checks={safety:s.ppe,mount:s.mounted,zero:s.zero===0,first:s.readings.length>=1,second:s.readings.length>=2,third:s.readings.length===3,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.linkage)<=.05},weights={safety:10,mount:10,zero:10,first:15,second:15,third:15,calculation:25};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function inductionGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount virtual coil.';if(s.zero===null)return 'Record stationary reference.';if(s.run)return 'Capture signed average voltage.';if(s.readings.length<3)return s.mode?'Move the virtual magnet.':'Select '+trials[s.readings.length]+' passage.';if(s.reported===null)return 'Use magnitude of average voltage × duration for each passage and average the results.';return 'Save observation.'}
export function inductionStudentState(s){const {caseId,...visible}=s;return visible}
