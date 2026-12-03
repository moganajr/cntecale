import {density,uncertainty} from './generalChemistry.js';

// Synthetic, benign educational samples; not certified chemical reference data.
export const DENSITY_SAMPLES=Object.freeze({
 'density-a':Object.freeze({label:'Virtual liquid A',volumeMl:40,massG:39.920}),
 'density-b':Object.freeze({label:'Virtual liquid B',volumeMl:50,massG:46.000}),
 'density-c':Object.freeze({label:'Virtual liquid C',volumeMl:30,massG:37.800})
});
export const DENSITY_ASSIGNMENTS=Object.freeze(Object.entries(DENSITY_SAMPLES).map(([id,s])=>Object.freeze({id,prompt:'Determine the density of '+s.label+' by measuring net mass and volume. Record your calculated density in g/mL.'})));
export function newDensityRoom(id='density-a'){
 if(!Object.hasOwn(DENSITY_SAMPLES,id))throw Error('Unknown density sample');
 return {sampleId:id,sampleLabel:DENSITY_SAMPLES[id].label,ppe:false,calibrated:false,container:false,tared:false,collected:false,weighed:false,massG:0,volumeMl:0,readingMl:null,eyeLevel:false,reportedDensity:null,records:[],events:[]};
}
const round=(n,d=3)=>Number(n.toFixed(d));
export function densityAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid density operation');
 const sample=DENSITY_SAMPLES[s.sampleId];if(!sample)throw Error('Unknown density sample');
 const log=(ok,message)=>{s.events.push({kind:id,accepted:ok,message});if(s.events.length>150)s.events.shift();return message};
 if(id==='ppe'){s.ppe=true;return log(true,'Safety preparation complete')}
 if(!s.ppe)return log(false,'Complete safety preparation first');
 if(s.records.length)return log(false,'Observation already recorded; submit or begin a new practical');
 if(id.startsWith('calibrate:')){
  const value=Number(id.slice(10));if(s.container||!Number.isFinite(value)||Math.abs(value-50)>.002001)return log(false,'Reference check outside teaching tolerance');
  s.calibrated=true;return log(true,'Reference check accepted');
 }
 if(id==='container'){if(!s.calibrated||s.container)return log(false,'Calibrate before placing empty vessel');s.container=true;return log(true,'Empty vessel placed')}
 if(id==='tare'){if(!s.container||s.collected)return log(false,'Tare the empty vessel');s.tared=true;return log(true,'Balance zeroed')}
 if(id==='collect'){if(!s.tared||s.collected)return log(false,'Prepare the empty vessel before collecting the sample');s.collected=true;s.volumeMl=sample.volumeMl;return log(true,'Virtual sample collected')}
 if(id==='weigh'){if(!s.collected||s.weighed)return log(false,'Collect the sample before weighing');s.weighed=true;s.massG=sample.massG;return log(true,'Net mass measured')}
 if(id.startsWith('observe:')){
  const match=/^observe:(\d{1,3}(?:\.\d)?):(true|false)$/.exec(id);if(!match)throw Error('Invalid volume observation');
  const value=Number(match[1]);if(!s.collected||match[2]!=='true'||value<=0||Math.abs(value-s.volumeMl)>.5)return log(false,'Observe the liquid level at eye height');
  s.readingMl=value;s.eyeLevel=true;s.reportedDensity=null;return log(true,'Volume observation saved');
 }
 if(id.startsWith('calculate:')){
  const match=/^calculate:(\d{1,2}(?:\.\d{1,4})?)$/.exec(id);if(!match)throw Error('Invalid density calculation');
  const value=Number(match[1]);if(!s.weighed||s.readingMl===null||value<=0||value>20)return log(false,'Enter a density after recording the mass and volume');
  s.reportedDensity=value;return log(true,'Calculation recorded');
 }
 if(id==='record'){
  if(!s.weighed||s.readingMl===null||s.reportedDensity===null)return log(false,'Complete the observations and calculation');
  s.records.push({sample:s.sampleLabel,massG:s.massG,volumeMl:s.readingMl,reportedDensity:s.reportedDensity,idealized:true});
  return log(true,'Observation recorded');
 }
 throw Error('Unsupported density operation');
}
export function densityAssessment(s){
 const r=s.records[0],expected=r?density(r.massG,r.volumeMl):0;
 const checks={safety:s.ppe,calibration:s.calibrated,tare:s.tared,collection:s.collected,mass:s.weighed,volume:s.eyeLevel&&s.readingMl!==null,calculation:!!r&&Math.abs(r.reportedDensity-expected)<=Math.max(.005,expected*.005)};
 const weights={safety:15,calibration:15,tare:10,collection:10,mass:15,volume:15,calculation:20};
 const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {checks,score,passed:Object.values(checks).every(Boolean)};
}
export function densityAnalysis(record){
 if(!record)return null;
 return {density:round(density(record.massG,record.volumeMl),4),standardUncertainty:uncertainty(record.massG,record.volumeMl),massU:.002,volumeU:.5};
}
export function densityGuide(s){
 if(!s.ppe)return 'Prepare personal protective equipment.';
 if(!s.calibrated)return 'Check the balance reference reading.';
 if(!s.container)return 'Place an empty sample vessel on the balance.';
 if(!s.tared)return 'Tare the empty vessel.';
 if(!s.collected)return 'Collect the assigned virtual sample.';
 if(!s.weighed)return 'Measure the net mass.';
 if(s.readingMl===null)return 'Observe the liquid level at eye height and enter the reading.';
 if(s.reportedDensity===null)return 'Calculate density as mass divided by volume, in g/mL.';
 if(!s.records.length)return 'Record the observations and calculation.';
 return 'Review the measurement analysis and competency result.';
}
export function densityStudentState(s){const {sampleLabel,ppe,calibrated,container,tared,collected,weighed,massG,volumeMl,readingMl,eyeLevel,reportedDensity,records}=s;return {sampleLabel,ppe,calibrated,container,tared,collected,weighed,massG,volumeMl,readingMl,eyeLevel,reportedDensity,records}}
