/** Synthetic classroom cooling and thermal expansion model, not real material or insulation specifications. */
export const COOLING_CASES=Object.freeze({'heat-a':Object.freeze({ambient:22,start:45,k:.12,alpha:.000012}),'heat-b':Object.freeze({ambient:24,start:48,k:.15,alpha:.000018}),'heat-c':Object.freeze({ambient:25,start:50,k:.18,alpha:.000024})});
export const COOLING_ASSIGNMENTS=Object.freeze(Object.keys(COOLING_CASES).map(id=>Object.freeze({id,prompt:'Compare two virtual cooling curves over ten minutes, then observe three synthetic rod lengths and estimate the cooling difference and linear expansion coefficient.'})));
const round=(v,d=3)=>Number(v.toFixed(d));
export function newCoolingRoom(id='heat-a'){if(!Object.hasOwn(COOLING_CASES,id))throw Error('Unknown assignment');const c=COOLING_CASES[id];return {caseId:id,ambient:c.ambient,start:c.start,ppe:false,mounted:false,mode:null,run:null,readings:[],temperature:null,expansion:[],reported:null,records:[]}}
export function coolingAnalysis(s){if(s.readings.length!==2||s.expansion.length!==3)return null;const difference=round(s.readings[1].points.at(-1).temperature-s.readings[0].points.at(-1).temperature),base=s.expansion[0],last=s.expansion.at(-1),coefficient=round((last.length-base.length)/(base.length*(last.temperature-base.temperature))*1000000,3);return {difference,coefficient,simulationOnly:true}}
export function coolingAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Virtual sensor mounted'}
 if(/^mode:(bare|insulated)$/.test(id)){const mode=id.slice(5);if(!s.mounted||s.run||s.readings.length>=2||mode!==['bare','insulated'][s.readings.length])return 'Select next virtual vessel';s.mode=mode;return 'Vessel selected'}
 if(id==='release'){if(!s.mode||s.run||s.readings.length>=2)return 'Select vessel first';const c=COOLING_CASES[s.caseId],k=c.k*(s.mode==='insulated'?.5:1);s.run={mode:s.mode,points:[0,2,4,6,8,10].map(t=>({time:t,temperature:round(c.ambient+(c.start-c.ambient)*Math.exp(-k*t),2)}))};return 'Synthetic cooling curve available'}
 if(id==='measure'){if(!s.run)return 'Observe cooling first';s.readings.push({...s.run,points:s.run.points.map(p=>({...p}))});s.run=null;s.mode=null;return 'Cooling observation captured'}
 if(/^temperature:(20|30|40)$/.test(id)){const v=Number(id.slice(12));if(s.readings.length!==2||s.temperature!==null||v!==[20,30,40][s.expansion.length])return 'Select next virtual temperature';s.temperature=v;return 'Rod state selected'}
 if(id==='expand'){if(s.temperature===null)return 'Select temperature first';s.expansion.push({temperature:s.temperature,length:round(1+COOLING_CASES[s.caseId].alpha*(s.temperature-20),6)});s.temperature=null;return 'Length observation captured'}
 if(/^calculate:\d{1,2}(?:\.\d{1,3})?:\d{1,2}(?:\.\d{1,3})?$/.test(id)){const [,difference,coefficient]=id.split(':').map(Number);if(s.expansion.length!==3||difference>30||coefficient>50)return 'Complete observations';s.reported={difference,coefficient};return 'Estimates entered'}
 if(id==='record'){if(!s.reported||s.expansion.length!==3)return 'Complete notebook';s.records.push({simulationOnly:true,observations:s.readings.map(r=>({...r,points:r.points.map(p=>({...p}))})),expansion:s.expansion.map(r=>({...r})),reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function coolingAssessment(s){const a=coolingAnalysis(s),r=s.reported,checks={safety:s.ppe,mount:s.mounted,cooling:s.readings.length===2,expansion:s.expansion.length===3,difference:!!a&&s.records.length===1&&Math.abs(r.difference-a.difference)<=.05,coefficient:!!a&&s.records.length===1&&Math.abs(r.coefficient-a.coefficient)<=.1},weights={safety:10,mount:10,cooling:25,expansion:25,difference:15,coefficient:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function coolingGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount virtual sensor.';if(s.readings.length<2)return s.run?'Capture cooling curve.':s.mode?'Observe virtual cooling.':'Select next vessel.';if(s.expansion.length<3)return s.temperature===null?'Select next virtual rod temperature.':'Capture length.';if(!s.reported)return 'Subtract final bare temperature from insulated temperature; use ΔL/(L₀ΔT) × 10⁶ for the coefficient in microunits per °C.';return 'Save observation.'}
export function coolingStudentState(s){const {caseId,...visible}=s;return visible}
