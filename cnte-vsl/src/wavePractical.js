/** Ideal virtual standing-wave model; no real sound generation or high-power source. */
export const WAVE_CASES=Object.freeze({'wave-a':2.4,'wave-b':3.6,'wave-c':4.8});
export const WAVE_ASSIGNMENTS=Object.freeze(Object.keys(WAVE_CASES).map(id=>Object.freeze({id,prompt:'Tune a virtual 1.2 m standing-wave medium for harmonics 1, 2 and 3; record frequency and node spacing, then estimate mean wave speed.'})));
const round=(v,d=4)=>Number(v.toFixed(d)),freqs=[1,1.5,2,2.5,3,3.5,4,4.5,5,6];
export function newWaveRoom(id='wave-a'){if(!Object.hasOwn(WAVE_CASES,id))throw Error('Unknown assignment');return {caseId:id,length:1.2,ppe:false,mounted:false,harmonic:null,frequency:null,amplitude:.02,response:null,run:null,readings:[],reported:null,records:[]}}
function response(s){if(s.harmonic===null||s.frequency===null)return null;const f=s.harmonic*WAVE_CASES[s.caseId]/(2*s.length);return round(1/(1+16*(s.frequency-f)**2))}
export function waveAnalysis(s){if(s.readings.length!==3)return null;const values=s.readings.map(r=>r.frequency*2*r.nodeSpacing);return {speed:round(values.reduce((n,v)=>n+v,0)/values.length),halfRange:round((Math.max(...values)-Math.min(...values))/2),simulationOnly:true}}
export function waveAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Virtual generator mounted'}
 if(/^harmonic:[123]$/.test(id)){const n=Number(id.slice(9));if(!s.mounted||s.run||s.readings.length>=3||n!==s.readings.length+1)return 'Select assigned harmonic';s.harmonic=n;s.frequency=null;s.response=null;return 'Harmonic selected'}
 if(/^frequency:\d(?:\.\d)?$/.test(id)){const f=Number(id.slice(10));if(!freqs.includes(f)||!s.harmonic||s.run)return 'Frequency unavailable';s.frequency=f;s.response=response(s);return 'Frequency selected'}
 if(/^amplitude:0\.0[246]$/.test(id)){if(!s.mounted||s.run)return 'Adjustment unavailable';s.amplitude=Number(id.slice(10));return 'Virtual amplitude selected'}
 if(id==='release'){if(!s.harmonic||s.frequency===null||s.run||s.response<.99)return 'Tune to a clear standing pattern first';s.run={harmonic:s.harmonic,frequency:s.frequency,amplitude:s.amplitude,nodeSpacing:round(s.length/s.harmonic),nodes:Array.from({length:s.harmonic+1},(_,i)=>round(i*s.length/s.harmonic))};return 'Standing pattern captured'}
 if(id==='measure'){if(!s.run)return 'Capture pattern first';s.readings.push({...s.run,nodes:[...s.run.nodes]});s.run=null;s.harmonic=null;s.frequency=null;s.response=null;return 'Observation saved'}
 if(/^calculate:\d(?:\.\d{1,4})?$/.test(id)){const v=Number(id.slice(10));if(s.readings.length!==3||v>10)return 'Complete three trials';s.reported=v;return 'Wave speed entered'}
 if(id==='record'){if(s.reported===null||s.readings.length!==3)return 'Complete notebook';s.records.push({simulationOnly:true,observations:s.readings.map(r=>({...r,nodes:[...r.nodes]})),reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function waveAssessment(s){const a=waveAnalysis(s),checks={safety:s.ppe,mount:s.mounted,first:s.readings.length>=1,second:s.readings.length>=2,third:s.readings.length===3,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.speed)<=.05},weights={safety:10,mount:10,first:15,second:15,third:15,calculation:35};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function waveGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount generator.';if(s.run)return 'Record node spacing and frequency.';if(s.readings.length<3){if(!s.harmonic)return 'Select harmonic '+(s.readings.length+1)+'.';if(s.response===null||s.response<.99)return 'Adjust frequency and observe the response indicator.';return 'Capture the standing pattern.'}if(s.reported===null)return 'Wavelength is twice adjacent node spacing; use v = f × wavelength and average the three estimates.';return 'Save observation.'}
export function waveStudentState(s){const {caseId,...visible}=s;return visible}
