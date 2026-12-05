/** Ideal open-tank hydrostatics; synthetic liquids and observations, no pressurized apparatus. */
export const FLUID_CASES=Object.freeze({'fluid-a':800,'fluid-b':1000,'fluid-c':1200});
export const FLUID_ASSIGNMENTS=Object.freeze(Object.keys(FLUID_CASES).map(id=>Object.freeze({id,prompt:'Observe gauge pressure at three virtual depths and buoyant force for two displaced volumes. Estimate density and compare the larger buoyant force.'})));
const round=(v,d=4)=>Number(v.toFixed(d));
export function newFluidRoom(id='fluid-a'){if(!Object.hasOwn(FLUID_CASES,id))throw Error('Unknown virtual liquid');return {caseId:id,ppe:false,mounted:false,depth:null,volume:null,pressure:[],buoyancy:[],reported:null,records:[]}}
export function fluidAnalysis(s){if(s.pressure.length!==3||s.buoyancy.length!==2)return null;const slope=s.pressure.reduce((n,r)=>n+r.depth*r.gauge,0)/s.pressure.reduce((n,r)=>n+r.depth**2,0),density=slope/9.81;return {density:round(density,2),pressureSlope:round(slope,2),predictedForce:round(density*9.81*s.buoyancy.at(-1).volume/1000000),observedForce:s.buoyancy.at(-1).force,simulationOnly:true}}
export function fluidAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Virtual probe mounted'}
 if(/^depth:0\.[123]$/.test(id)){const d=Number(id.slice(6));if(!s.mounted||s.depth!==null||s.pressure.length>=3||d!==[.1,.2,.3][s.pressure.length])return 'Select next depth';s.depth=d;return 'Virtual depth selected'}
 if(id==='measure'){if(s.depth===null)return 'Select depth first';s.pressure.push({depth:s.depth,gauge:round(FLUID_CASES[s.caseId]*9.81*s.depth,2)});s.depth=null;return 'Gauge observation captured'}
 if(/^volume:(100|200)$/.test(id)){const v=Number(id.slice(7));if(s.pressure.length!==3||s.volume!==null||s.buoyancy.length>=2||v!==[100,200][s.buoyancy.length])return 'Complete pressure observations and select next volume';s.volume=v;return 'Virtual displacement selected'}
 if(id==='float'){if(s.volume===null)return 'Select displacement first';s.buoyancy.push({volume:s.volume,force:round(FLUID_CASES[s.caseId]*9.81*s.volume/1000000)});s.volume=null;return 'Buoyant force captured'}
 if(/^calculate:\d{1,4}(?:\.\d{1,2})?:\d(?:\.\d{1,4})?$/.test(id)){const [,density,force]=id.split(':').map(Number);if(s.pressure.length!==3||s.buoyancy.length!==2||density>2000||force>5)return 'Complete observations';s.reported={density,force};return 'Estimates entered'}
 if(id==='record'){if(!s.reported||s.buoyancy.length!==2)return 'Complete notebook';s.records.push({simulationOnly:true,pressure:s.pressure.map(r=>({...r})),buoyancy:s.buoyancy.map(r=>({...r})),reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function fluidAssessment(s){const a=fluidAnalysis(s),r=s.reported,checks={safety:s.ppe,mount:s.mounted,pressure:s.pressure.length===3,buoyancy:s.buoyancy.length===2,density:!!a&&s.records.length===1&&Math.abs(r.density-a.density)<=2,force:!!a&&s.records.length===1&&Math.abs(r.force-a.predictedForce)<=.015},weights={safety:10,mount:10,pressure:25,buoyancy:25,density:15,force:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function fluidGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount virtual probe.';if(s.pressure.length<3)return s.depth===null?'Set next virtual depth.':'Capture gauge pressure.';if(s.buoyancy.length<2)return s.volume===null?'Select next displaced volume.':'Capture buoyant force.';if(!s.reported)return 'Density = pressure-depth slope / g; buoyant force = density × g × displaced volume in cubic metres.';return 'Save observation.'}
export function fluidStudentState(s){const {caseId,...visible}=s;return visible}
