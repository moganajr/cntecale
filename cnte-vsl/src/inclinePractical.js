/** Ideal virtual cart motion, without friction or rotational inertia. */
export const INCLINE_CASES=Object.freeze({'ramp-a':Object.freeze([10,20]),'ramp-b':Object.freeze([15,25]),'ramp-c':Object.freeze([20,30])});
export const INCLINE_ASSIGNMENTS=Object.freeze(Object.entries(INCLINE_CASES).map(([id,angles])=>Object.freeze({id,prompt:'Compare ideal cart motion at '+angles.join(' and ')+' degrees over a virtual one-metre track; estimate each acceleration from observed time.'})));
const round=(v,d=3)=>Number(v.toFixed(d));
export function newInclineRoom(id='ramp-a'){if(!Object.hasOwn(INCLINE_CASES,id))throw Error('Unknown assignment');return {caseId:id,angles:[...INCLINE_CASES[id]],ppe:false,mounted:false,angle:null,run:null,readings:[],reported:null,records:[]}}
export function inclineAnalysis(s){if(s.readings.length!==2)return null;const a=s.readings.map(r=>round(2*r.distance/r.time**2));return {acceleration:a,ratio:round(a[1]/a[0]),simulationOnly:true}}
export function inclineAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Virtual station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.run||s.readings.length)return 'Cart already positioned';s.mounted=true;return 'Virtual cart positioned'}
 if(/^slope:(10|15|20|25|30)$/.test(id)){const angle=Number(id.slice(6));if(!s.mounted||s.run||s.readings.length>=2||angle!==s.angles[s.readings.length])return 'Use the assigned slope in order';s.angle=angle;return 'Virtual incline adjusted'}
 if(id==='release'){if(!s.mounted||s.angle===null||s.run||s.readings.length>=2||s.angle!==s.angles[s.readings.length])return 'Set assigned incline first';const a=9.81*Math.sin(s.angle*Math.PI/180),time=Math.sqrt(2/a);s.run={angle:s.angle,distance:1,time:round(time),points:[0,.25,.5,.75,1].map(frac=>({t:round(time*frac),v:round(a*time*frac),s:round(frac*frac)}))};return 'Virtual timing observation available'}
 if(id==='measure'){if(!s.run)return 'Release cart first';s.readings.push({...s.run,points:s.run.points.map(v=>({...v}))});s.run=null;s.angle=null;return 'Observation captured'}
 if(/^calculate:\d(?:\.\d{1,3})?:\d(?:\.\d{1,3})?$/.test(id)){const [,a,b]=id.split(':').map(Number);if(s.readings.length!==2||a>9.81||b>9.81)return 'Complete both trials';s.reported=[a,b];return 'Estimates entered'}
 if(id==='record'){if(!s.reported||s.readings.length!==2)return 'Complete notebook';s.records.push({simulationOnly:true,observations:s.readings.map(r=>({...r,points:r.points.map(p=>({...p}))})),reported:[...s.reported]});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function inclineAssessment(s){const a=inclineAnalysis(s),checks={safety:s.ppe,mount:s.mounted,first:s.readings.length>=1,second:s.readings.length===2,calculation1:!!a&&s.records.length===1&&Math.abs(s.reported[0]-a.acceleration[0])<=.03,calculation2:!!a&&s.records.length===1&&Math.abs(s.reported[1]-a.acceleration[1])<=.03},weights={safety:10,mount:10,first:25,second:25,calculation1:15,calculation2:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function inclineGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Position the virtual cart.';if(s.run)return 'Capture the timing observation.';if(s.readings.length<2)return s.angle===null?'Select '+s.angles[s.readings.length]+' degrees.':'Release the virtual cart.';if(!s.reported)return 'Use a = 2s/t² for each measured time, starting from rest.';return 'Save the observation.'}
export function inclineStudentState(s){const {caseId,...visible}=s;return visible}
