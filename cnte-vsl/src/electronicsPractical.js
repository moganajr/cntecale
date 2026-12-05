/** Synthetic low-voltage electronics teaching model; no real component or wiring specifications. */
export const ELECTRONICS_CASES=Object.freeze({'circuit-a':Object.freeze({threshold:.4,tau:1}),'circuit-b':Object.freeze({threshold:.5,tau:2}),'circuit-c':Object.freeze({threshold:.6,tau:3})});
export const ELECTRONICS_ASSIGNMENTS=Object.freeze(Object.keys(ELECTRONICS_CASES).map(id=>Object.freeze({id,prompt:'Record four fictional diode current observations, compare them with an ideal virtual charging curve, and estimate the final forward current and time constant.'})));
const round=(v,d=4)=>Number(v.toFixed(d)),settings=[-.5,.3,.6,.9];
export function newElectronicsRoom(id='circuit-a'){if(!Object.hasOwn(ELECTRONICS_CASES,id))throw Error('Unknown assignment');return {caseId:id,ppe:false,mounted:false,voltage:null,diode:[],run:null,charging:[],reported:null,records:[]}}
export function electronicsAnalysis(s){if(s.diode.length!==4||s.charging.length!==7)return null;const p=s.charging[1],tau=-p.time/Math.log(1-p.voltage/3);return {current:s.diode.at(-1).current,timeConstant:round(tau,3),simulationOnly:true}}
export function electronicsAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Virtual module mounted'}
 if(/^voltage:(-0\.5|0\.[369])$/.test(id)){const v=Number(id.slice(8));if(!s.mounted||s.voltage!==null||v!==settings[s.diode.length])return 'Select next virtual setting';s.voltage=v;return 'Virtual setting selected'}
 if(id==='measure'){if(s.voltage===null)return 'Select voltage first';const c=ELECTRONICS_CASES[s.caseId];s.diode.push({voltage:s.voltage,current:round(Math.max(0,s.voltage-c.threshold)*2,3)});s.voltage=null;return 'Synthetic current captured'}
 if(id==='release'){if(s.diode.length!==4||s.run||s.charging.length)return 'Complete diode observations first';const tau=ELECTRONICS_CASES[s.caseId].tau;s.run={points:Array.from({length:7},(_,t)=>({time:t,voltage:round(3*(1-Math.exp(-t/tau)))}))};return 'Synthetic charging trace available'}
 if(id==='capture'){if(!s.run)return 'Observe charging first';s.charging=s.run.points.map(p=>({...p}));s.run=null;return 'Charging trace captured'}
 if(/^calculate:\d(?:\.\d{1,3})?:\d(?:\.\d{1,3})?$/.test(id)){const [,current,tau]=id.split(':').map(Number);if(s.charging.length!==7||current>3||tau>9)return 'Complete observations';s.reported={current,tau};return 'Estimates entered'}
 if(id==='record'){if(!s.reported||s.charging.length!==7)return 'Complete notebook';s.records.push({simulationOnly:true,diode:s.diode.map(p=>({...p})),charging:s.charging.map(p=>({...p})),reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function electronicsAssessment(s){const a=electronicsAnalysis(s),r=s.reported,checks={safety:s.ppe,mount:s.mounted,diode:s.diode.length===4,charging:s.charging.length===7,current:!!a&&s.records.length===1&&Math.abs(r.current-a.current)<=.02,tau:!!a&&s.records.length===1&&Math.abs(r.tau-a.timeConstant)<=.05},weights={safety:10,mount:10,diode:25,charging:25,current:15,tau:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function electronicsGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount virtual module.';if(s.diode.length<4)return s.voltage===null?'Select next virtual voltage.':'Capture current.';if(!s.charging.length)return s.run?'Capture charging trace.':'Observe ideal charging.';if(!s.reported)return 'Read final forward current; estimate τ = −t / ln(1 − V/3) using the one-second reading.';return 'Save observation.'}
export function electronicsStudentState(s){const {caseId,...visible}=s;return visible}
