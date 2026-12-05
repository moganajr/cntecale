/** Ideal low-energy classroom model; dissipative loss is a synthetic fraction, not a real friction model. */
export const ENERGY_CASES=Object.freeze({'energy-a':Object.freeze({mass:.5,height:.2,loss:.25}),'energy-b':Object.freeze({mass:.75,height:.3,loss:.3}),'energy-c':Object.freeze({mass:1,height:.4,loss:.4})});
export const ENERGY_ASSIGNMENTS=Object.freeze(Object.entries(ENERGY_CASES).map(([id,c])=>Object.freeze({id,prompt:'Compare smooth and dissipative virtual tracks for a '+c.mass+' kg cart descending '+c.height+' m; calculate the final kinetic energy and dissipated fraction.'})));
const round=(v,d=4)=>Number(v.toFixed(d));
export function newEnergyRoom(id='energy-a'){if(!Object.hasOwn(ENERGY_CASES,id))throw Error('Unknown assignment');const c=ENERGY_CASES[id];return {caseId:id,mass:c.mass,height:c.height,ppe:false,mounted:false,mode:null,run:null,readings:[],reported:null,records:[]}}
export function energyAnalysis(s){if(s.readings.length!==2)return null;const a=s.readings[0].points.at(-1),b=s.readings[1].points.at(-1);return {smoothKinetic:a.kinetic,dissipativeKinetic:b.kinetic,dissipatedPercent:round(100*b.thermal/(b.kinetic+b.thermal),2),simulationOnly:true}}
export function energyAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Cart already mounted';s.mounted=true;return 'Virtual cart positioned'}
 if(['mode:smooth','mode:dissipative'].includes(id)){const mode=id.slice(5);if(!s.mounted||s.run||s.readings.length>=2||mode!==(s.readings.length===0?'smooth':'dissipative'))return 'Select assigned track';s.mode=mode;return 'Track selected'}
 if(id==='release'){if(!s.mode||s.run||s.readings.length>=2)return 'Select track first';const c=ENERGY_CASES[s.caseId],initial=c.mass*9.81*c.height,loss=s.mode==='smooth'?0:c.loss;s.run={mode:s.mode,mass:c.mass,height:c.height,points:[0,.25,.5,.75,1].map(p=>({progress:p,potential:round(initial*(1-p)),kinetic:round(initial*p*(1-loss)),thermal:round(initial*p*loss),total:round(initial)}))};return 'Virtual transformation available'}
 if(id==='measure'){if(!s.run)return 'Release cart first';s.readings.push({...s.run,points:s.run.points.map(p=>({...p}))});s.run=null;s.mode=null;return 'Energy observation captured'}
 if(/^calculate:\d(?:\.\d{1,4})?:\d{1,3}(?:\.\d{1,2})?$/.test(id)){const [,kinetic,percent]=id.split(':').map(Number);if(s.readings.length!==2||kinetic>5||percent>100)return 'Complete both observations';s.reported={kinetic,percent};return 'Estimates entered'}
 if(id==='record'){if(!s.reported||s.readings.length!==2)return 'Complete notebook';s.records.push({simulationOnly:true,observations:s.readings.map(r=>({...r,points:r.points.map(p=>({...p}))})),reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function energyAssessment(s){const a=energyAnalysis(s),r=s.reported,checks={safety:s.ppe,mount:s.mounted,smooth:s.readings.length>=1,dissipative:s.readings.length===2,kinetic:!!a&&s.records.length===1&&Math.abs(r.kinetic-a.dissipativeKinetic)<=.01,loss:!!a&&s.records.length===1&&Math.abs(r.percent-a.dissipatedPercent)<=.2},weights={safety:10,mount:10,smooth:20,dissipative:20,kinetic:20,loss:20};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function energyGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Position the virtual cart.';if(s.run)return 'Capture the energy observation.';if(s.readings.length<2)return s.mode?'Release cart.':'Select '+(s.readings.length?'dissipative':'smooth')+' track.';if(!s.reported)return 'Use final kinetic energy on the dissipative track and calculate 100 × thermal / (kinetic + thermal).';return 'Save observation.'}
export function energyStudentState(s){const {caseId,...visible}=s;return visible}
