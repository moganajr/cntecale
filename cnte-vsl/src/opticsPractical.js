/** Ideal paraxial educational bench. No real high-intensity light sources. */
export const OPTICS_CASES=Object.freeze({'lens-a':Object.freeze({kind:'lens',f:8}),'lens-b':Object.freeze({kind:'lens',f:10}),'mirror-a':Object.freeze({kind:'mirror',f:12})});
export const OPTICS_ASSIGNMENTS=Object.freeze(Object.entries(OPTICS_CASES).map(([id,c])=>Object.freeze({id,prompt:'Use the virtual '+(c.kind==='lens'?'converging lens':'concave mirror')+', find the image screen position at object distances 30 and 40 cm, and estimate focal length and first-trial magnification magnitude.'})));
const round=(v,d=3)=>Number(v.toFixed(d));
export function newOpticsRoom(id='lens-a'){if(!Object.hasOwn(OPTICS_CASES,id))throw Error('Unknown optical case');return {caseId:id,kind:OPTICS_CASES[id].kind,ppe:false,mounted:false,object:null,screen:20,blur:null,readings:[],reported:null,records:[]}}
function idealImage(s){const f=OPTICS_CASES[s.caseId].f;return s.object*f/(s.object-f)}
function update(s){s.blur=s.object===null?null:round(Math.abs(s.screen-idealImage(s)),2);s.rayEnds=s.object===null?[]:[round(1-s.screen/OPTICS_CASES[s.caseId].f),round(-s.screen/s.object)]}
export function opticsAnalysis(s){if(s.readings.length!==2)return null;const values=s.readings.map(({u,v})=>u*v/(u+v));return {focalLength:round((values[0]+values[1])/2,2),magnification:round(s.readings[0].v/s.readings[0].u,3),halfRange:round(Math.abs(values[0]-values[1])/2,3),simulationOnly:true}}
export function opticsAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual operation');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){s.mounted=true;return 'Optical element mounted'}
 if(/^object:(30|40)$/.test(id)){const u=Number(id.slice(7));if(!s.mounted||s.readings.length>=2||u!==(s.readings.length===0?30:40))return 'Use the assigned object position';s.object=u;s.screen=20;update(s);return 'Object positioned'}
 if(/^screen:\d{1,2}(?:\.\d)?$/.test(id)){const v=Number(id.slice(7));if(s.object===null||s.readings.some(r=>r.u===s.object)||v<5||v>60)return 'Screen adjustment unavailable';s.screen=v;update(s);return 'Screen positioned'}
 if(id==='measure'){if(s.object===null||s.readings.some(r=>r.u===s.object)||s.blur>.2)return 'Find a sharp virtual image first';s.readings.push({u:s.object,v:s.screen,blur:s.blur});return 'Image observation captured'}
 if(/^calculate:\d{1,2}(?:\.\d{1,2})?:\d(?:\.\d{1,3})?$/.test(id)){const [,f,m]=id.split(':').map(Number);if(s.readings.length!==2||f>30||m>5)return 'Complete both observations';s.reported={f,m};return 'Estimates saved'}
 if(id==='record'){if(!s.reported||s.readings.length!==2)return 'Complete notebook';s.records.push({simulationOnly:true,element:s.kind,observations:s.readings.map(v=>({...v})),reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function opticsAssessment(s){const a=opticsAnalysis(s),r=s.reported,checks={safety:s.ppe,mount:s.mounted,first:s.readings.length>=1,second:s.readings.length===2,focal:!!a&&s.records.length===1&&Math.abs(r.f-a.focalLength)<=.12,magnification:!!a&&s.records.length===1&&Math.abs(r.m-a.magnification)<=.015},weights={safety:10,mount:10,first:25,second:25,focal:20,magnification:10};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function opticsGuide(s){if(!s.ppe)return 'Prepare the station.';if(!s.mounted)return 'Mount the assigned virtual optical element.';if(s.readings.length<2){const u=s.readings.length===0?30:40;if(s.object!==u)return 'Set the assigned object distance to '+u+' cm.';return 'Adjust the screen until the virtual blur is near zero, then capture the observation.'}if(!s.reported)return 'Calculate each f = uv/(u+v), average both values; first magnification magnitude = v/u.';return 'Save the observation.'}
export function opticsStudentState(s){const {caseId,...visible}=s;return visible}
