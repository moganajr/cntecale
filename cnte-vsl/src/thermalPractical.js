// Ideal water calorimetry teaching model, using bounded virtual energy inputs.
// Not a real heater, thermal-design tool, or calibrated instrument.
export const WATER_SPECIFIC_HEAT=4.18;
export const THERMAL_CASES=Object.freeze({
 'thermal-a':Object.freeze({label:'Water sample A',massG:100,initialC:20,energyJ:3344}),
 'thermal-b':Object.freeze({label:'Water sample B',massG:150,initialC:22,energyJ:6270}),
 'thermal-c':Object.freeze({label:'Water sample C',massG:200,initialC:24,energyJ:5016})
});
export const THERMAL_ASSIGNMENTS=Object.freeze(Object.entries(THERMAL_CASES).map(([id,c])=>Object.freeze({id,prompt:'Determine the specific heat capacity of virtual '+c.label+' using '+c.massG+' g and a simulated total energy input of '+c.energyJ+' J.'})));
const round=(v,n=3)=>Number(v.toFixed(n)),near=(a,b,t)=>Number.isFinite(a)&&Math.abs(a-b)<=t+1e-8;
export function temperatureRise(energyJ,massG,c=WATER_SPECIFIC_HEAT){
 if(![energyJ,massG,c].every(Number.isFinite)||energyJ<0||massG<=0||c<=0)throw Error('Invalid ideal heat balance');
 return energyJ/(massG*c);
}
export function specificHeat(energyJ,massG,deltaC){
 if(![energyJ,massG,deltaC].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid calorimetry measurements');
 return energyJ/(massG*deltaC);
}
export function newThermalRoom(id='thermal-a'){
 if(!Object.hasOwn(THERMAL_CASES,id))throw Error('Unknown thermal assignment');
 const c=THERMAL_CASES[id];return {caseId:id,sampleLabel:c.label,assignedMassG:c.massG,energyTargetJ:c.energyJ,ppe:false,calorimeter:false,loaded:false,thermometer:false,massG:0,temperatureC:null,initialReading:null,finalReading:null,energyJ:0,timeS:0,steps:0,reportedC:null,points:[],records:[],events:[]};
}
export function thermalAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid thermal operation');
 const c=THERMAL_CASES[s.caseId];if(!c)throw Error('Unknown virtual sample');
 const log=(ok,message)=>{s.events.push({kind:id,accepted:ok,message});if(s.events.length>150)s.events.shift();return message};
 if(s.records.length)return log(false,'Observation already recorded.');
 if(id==='ppe'){s.ppe=true;return log(true,'Safety preparation complete.')}
 if(!s.ppe)return log(false,'Complete safety preparation first.');
 if(id==='calorimeter'){s.calorimeter=true;return log(true,'Virtual insulated calorimeter placed.')}
 if(id==='load'){if(!s.calorimeter||s.loaded)return log(false,'Place an empty calorimeter before loading.');s.loaded=true;s.massG=c.massG;s.temperatureC=c.initialC;return log(true,'Virtual water mass measured.')}
 if(id==='thermometer'){if(!s.loaded||s.thermometer)return log(false,'Load the water first.');s.thermometer=true;s.points=[{timeS:0,temperatureC:s.temperatureC,energyJ:0}];return log(true,'Virtual thermometer placed.')}
 if(id.startsWith('initial:')){
  const m=/^initial:(\d{1,2}(?:\.\d)?)$/.exec(id),v=m?Number(m[1]):NaN;
  if(!s.thermometer||s.steps||!near(v,s.temperatureC,.11))return log(false,'Observe the initial temperature before energy input.');
  s.initialReading=v;return log(true,'Initial observation saved.');
 }
 if(id==='heat'){
  if(s.initialReading===null||s.steps>=4)return log(false,'Virtual energy step unavailable.');
  s.steps++;s.energyJ=c.energyJ*s.steps/4;s.timeS=s.steps*15;s.temperatureC=round(c.initialC+temperatureRise(s.energyJ,s.massG),3);s.points.push({timeS:s.timeS,temperatureC:s.temperatureC,energyJ:s.energyJ});
  return log(true,'Bounded virtual energy input recorded.');
 }
 if(id.startsWith('final:')){
  const m=/^final:(\d{1,2}(?:\.\d)?)$/.exec(id),v=m?Number(m[1]):NaN;
  if(s.steps!==4||!near(v,s.temperatureC,.11)||v<=s.initialReading)return log(false,'Observe final temperature after the virtual energy input.');
  s.finalReading=v;s.reportedC=null;return log(true,'Final observation saved.');
 }
 if(id.startsWith('calculate:')){
  const m=/^calculate:(\d{1,2}(?:\.\d{1,4})?)$/.exec(id),v=m?Number(m[1]):NaN;
  if(s.finalReading===null||!Number.isFinite(v)||v<=0||v>20)return log(false,'Enter the calculated specific heat from the observations.');
  s.reportedC=v;return log(true,'Calculation saved.');
 }
 if(id==='record'){
  if(s.reportedC===null||s.finalReading===null)return log(false,'Complete the calculation before recording.');
  s.records.push({sample:s.sampleLabel,massG:s.massG,energyJ:s.energyJ,initialC:s.initialReading,finalC:s.finalReading,reportedC:s.reportedC,points:structuredClone(s.points),idealized:true});
  return log(true,'Calorimetry observation saved.');
 }
 throw Error('Unsupported thermal operation');
}
export function thermalAnalysis(r){
 if(!r)return null;const deltaC=r.finalC-r.initialC,c=specificHeat(r.energyJ,r.massG,deltaC);
 const standardUncertainty=c*Math.hypot(10/r.energyJ,.1/r.massG,Math.hypot(.1,.1)/deltaC);
 return {deltaC,specificHeat:c,standardUncertainty,energyBalanceJ:r.energyJ-r.massG*WATER_SPECIFIC_HEAT*deltaC,massU:.1,temperatureU:.1,energyU:10};
}
export function thermalAssessment(s){
 const r=s.records[0],a=r?thermalAnalysis(r):null;
 const checks={safety:s.ppe,apparatus:s.calorimeter&&s.thermometer,measurement:s.loaded&&s.massG===s.assignedMassG,initial:s.initialReading!==null,energy:s.steps===4&&s.energyJ===s.energyTargetJ,final:s.finalReading!==null,calculation:!!r&&near(r.reportedC,a.specificHeat,Math.max(.02,a.specificHeat*.005)),record:!!r};
 const weights={safety:10,apparatus:15,measurement:10,initial:10,energy:15,final:15,calculation:15,record:10};
 return {checks,score:Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0),passed:Object.values(checks).every(Boolean)};
}
export function thermalGuide(s){
 if(!s.ppe)return 'Prepare virtual safety equipment.';
 if(!s.calorimeter)return 'Place the virtual insulated calorimeter.';
 if(!s.loaded)return 'Collect and measure the assigned virtual water mass.';
 if(!s.thermometer)return 'Place the thermometer.';
 if(s.initialReading===null)return 'Record the initial temperature.';
 if(s.steps<4)return 'Apply the bounded virtual energy steps and observe the temperature graph.';
 if(s.finalReading===null)return 'Record the final temperature.';
 if(s.reportedC===null)return 'Calculate specific heat using Q divided by mass times temperature change.';
 return s.records.length?'Review the energy balance and measurement uncertainty.':'Save the observation.';
}
export function thermalStudentState(s){const {caseId,events,...view}=s;return view}
