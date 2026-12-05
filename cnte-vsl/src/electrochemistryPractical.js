/** Synthetic pH and conductivity teaching model; not a water-safety or instrument certification procedure. */
export const ELECTRO_CASES=Object.freeze({'water-a':Object.freeze({ph:6.4,ec:240}),'water-b':Object.freeze({ph:7.2,ec:620}),'water-c':Object.freeze({ph:8.1,ec:1120})});
export const ELECTRO_ASSIGNMENTS=Object.freeze(Object.keys(ELECTRO_CASES).map(id=>Object.freeze({id,prompt:'Complete both virtual meter checks, collect paired readings twice, and report the two mean values for the assigned synthetic sample.'})));
const round=(v,d=2)=>Number(v.toFixed(d));
export function newElectroRoom(id='water-a'){if(!Object.hasOwn(ELECTRO_CASES,id))throw Error('Unknown synthetic sample');return {caseId:id,sampleLabel:'Synthetic water '+id.slice(-1).toUpperCase(),ppe:false,phChecks:[],conductivityCheck:null,loaded:false,ph:[],ec:[],cleaned:0,reported:null,records:[]}}
export function electroAnalysis(s){if(s.ph.length!==2||s.ec.length!==2)return null;const stats=a=>({mean:round((a[0]+a[1])/2),halfRange:round(Math.abs(a[1]-a[0])/2)});return {ph:stats(s.ph),conductivity:stats(s.ec)}}
export function electroAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual operation');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare the station first';
 if(/^ph-check:(4|7)$/.test(id)){if(s.loaded||s.ph.length)return 'Check unavailable';const value=Number(id.slice(9));if(!s.phChecks.includes(value))s.phChecks.push(value);return 'Synthetic pH reference checked'}
 if(id==='ec-check'){if(s.loaded||s.ec.length)return 'Check unavailable';s.conductivityCheck=1000;return 'Synthetic conductivity reference checked'}
 if(id==='load'){if(s.phChecks.length!==2||s.conductivityCheck===null||s.loaded||s.cleaned!==s.ph.length||s.cleaned!==s.ec.length||s.cleaned>=2)return 'Complete reference checks and clear the station';s.loaded=true;return 'Virtual sample positioned'}
 if(id==='ph'){if(!s.loaded||s.ph.length!==s.cleaned)return 'pH reading unavailable';s.ph.push(round(ELECTRO_CASES[s.caseId].ph+(s.cleaned?.04:-.04)));return 'pH reading captured'}
 if(id==='ec'){if(!s.loaded||s.ec.length!==s.cleaned)return 'Conductivity reading unavailable';s.ec.push(ELECTRO_CASES[s.caseId].ec+(s.cleaned?8:-8));return 'Conductivity reading captured'}
 if(id==='clean'){if(!s.loaded||s.ph.length!==s.cleaned+1||s.ec.length!==s.cleaned+1)return 'Capture both readings first';s.loaded=false;s.cleaned++;return 'Virtual probe station cleared'}
 if(/^calculate:\d{1,2}(?:\.\d{1,2})?:\d{1,4}(?:\.\d{1,2})?$/.test(id)){const [,ph,ec]=id.split(':').map(Number);if(s.cleaned!==2||ph>14||ec>5000)return 'Complete trials and enter values in range';s.reported={ph,ec};return 'Reported means captured'}
 if(id==='record'){if(!s.reported||s.cleaned!==2)return 'Complete notebook';s.records.push({simulationOnly:true,sample:s.sampleLabel,phChecks:[...s.phChecks],conductivityCheck:s.conductivityCheck,ph:[...s.ph],ec:[...s.ec],reported:{...s.reported},units:{ph:'dimensionless',ec:'µS/cm'}});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function electroAssessment(s){const a=electroAnalysis(s),checks={safety:s.ppe,phCalibration:s.phChecks.length===2,ecCalibration:s.conductivityCheck!==null,phReadings:s.ph.length===2,ecReadings:s.ec.length===2,cleanup:s.cleaned===2,phCalculation:!!a&&s.records.length===1&&Math.abs(s.reported.ph-a.ph.mean)<=.05,ecCalculation:!!a&&s.records.length===1&&Math.abs(s.reported.ec-a.conductivity.mean)<=5},weights={safety:10,phCalibration:15,ecCalibration:15,phReadings:15,ecReadings:15,cleanup:10,phCalculation:10,ecCalculation:10};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function electroGuide(s){if(!s.ppe)return 'Prepare the virtual station.';if(s.phChecks.length<2)return 'Check the two synthetic pH references.';if(s.conductivityCheck===null)return 'Check the synthetic conductivity reference.';if(s.loaded)return s.ph.length===s.cleaned?'Read pH.':s.ec.length===s.cleaned?'Read conductivity.':'Clear the virtual station.';if(s.cleaned<2)return 'Position the sample.';if(!s.reported)return 'Calculate the arithmetic mean of each pair separately.';return 'Save the observation. These readings cannot establish water safety.'}
export function electroStudentState(s){const {caseId,...visible}=s;return visible}
