/** Synthetic optical rotation teaching model; not calibrated instrument or real sucrose data. */
export const POLAR_CASES=Object.freeze({'sugar-a':4,'sugar-b':12,'sugar-c':18});
export const POLAR_ASSIGNMENTS=Object.freeze(Object.keys(POLAR_CASES).map(id=>Object.freeze({id,prompt:'Locate the simulated minimum intensity for the blank, reference and two sample observations; use the observed angles to estimate concentration.'})));
const round=(n,d=3)=>Number(n.toFixed(d));
export function newPolarRoom(id='sugar-a'){if(!Object.hasOwn(POLAR_CASES,id))throw Error('Unknown sample');return {caseId:id,sampleLabel:'Synthetic sucrose '+id.slice(-1).toUpperCase(),ppe:false,tube:null,angle:0,intensity:null,blank:null,reference:null,readings:[],cleared:0,captured:false,reported:null,records:[]}}
function target(s){return s.tube==='blank'?2:s.tube==='reference'?7:2+POLAR_CASES[s.caseId]*.5+(s.readings.length?.1:-.1)}
function update(s){s.intensity=round(100*Math.sin((s.angle-target(s))*Math.PI/180)**2,4)}
export function polarAnalysis(s){if(s.blank===null||s.reference===null||s.readings.length!==2||s.reference<=s.blank)return null;const slope=(s.reference-s.blank)/10,mean=(s.readings[0]+s.readings[1])/2;return {mean:round(mean),slope:round(slope),concentration:round((mean-s.blank)/slope,2),halfRange:round(Math.abs(s.readings[1]-s.readings[0])/2/slope,2)}}
export function polarAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid operation');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(['blank','reference','load'].includes(id)){if(s.tube||id==='blank'&&s.blank!==null||id==='reference'&&(s.blank===null||s.reference!==null)||id==='load'&&(s.reference===null||s.readings.length>=2))return 'Tube unavailable';s.tube=id==='load'?'sample':id;s.angle=0;s.captured=false;update(s);return 'Virtual tube inserted'}
 if(/^angle:\d{1,2}(?:\.\d)?$/.test(id)){const v=Number(id.slice(6));if(!s.tube||s.captured||v>30)return 'Angle adjustment unavailable';s.angle=v;update(s);return 'Analyzer adjusted'}
 if(id==='measure'){if(!s.tube||s.captured)return 'Measurement unavailable';if(s.intensity>.0004)return 'Find the minimum indicated intensity';if(s.tube==='blank')s.blank=s.angle;else if(s.tube==='reference')s.reference=s.angle;else s.readings.push(s.angle);s.captured=true;return 'Rotation recorded'}
 if(id==='clean'){if(!s.tube||!s.captured)return 'Capture observation first';s.tube=null;s.intensity=null;s.cleared++;return 'Tube cleared'}
 if(/^calculate:\d{1,2}(?:\.\d{1,2})?$/.test(id)){const v=Number(id.slice(10));if(s.cleared!==4||v>30)return 'Complete all observations';s.reported=v;return 'Estimate entered'}
 if(id==='record'){if(s.reported===null||s.cleared!==4)return 'Complete notebook';s.records.push({simulationOnly:true,sample:s.sampleLabel,blank:s.blank,reference:s.reference,readings:[...s.readings],reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function polarAssessment(s){const a=polarAnalysis(s),checks={safety:s.ppe,blank:s.blank!==null,reference:s.reference!==null,repeats:s.readings.length===2,cleanup:s.cleared===4,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.concentration)<=.2},weights={safety:10,blank:15,reference:15,repeats:25,cleanup:10,calculation:25};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function polarGuide(s){if(!s.ppe)return 'Prepare the station.';if(s.tube)return s.captured?'Clear the tube.':'Adjust the analyzer to the minimum intensity, then capture the angle.';if(s.blank===null)return 'Insert the blank tube.';if(s.reference===null)return 'Insert the 10-unit teaching reference.';if(s.readings.length<2)return 'Insert the assigned sample.';if(s.reported===null)return 'Use 10 × (mean sample angle − blank angle) / (reference angle − blank angle).';return 'Save the observation.'}
export function polarStudentState(s){const {caseId,...visible}=s;return visible}
