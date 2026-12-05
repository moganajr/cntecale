/** Ideal small-angle virtual pendulum; values are illustrative. */
export const PENDULUM_CASES=Object.freeze({'pendulum-a':Object.freeze({lengths:Object.freeze([.25,.5,.75]),g:9.81}),'pendulum-b':Object.freeze({lengths:Object.freeze([.3,.6,.9]),g:9.7}),'pendulum-c':Object.freeze({lengths:Object.freeze([.4,.7,1]),g:9.9})});
export const PENDULUM_ASSIGNMENTS=Object.freeze(Object.entries(PENDULUM_CASES).map(([id,c])=>Object.freeze({id,prompt:'Time ten ideal oscillations at each assigned length ('+c.lengths.join(', ')+' m); estimate gravitational acceleration from the period-squared versus length graph.'})));
const round=(v,d=4)=>Number(v.toFixed(d));
export function newPendulumRoom(id='pendulum-a'){if(!Object.hasOwn(PENDULUM_CASES,id))throw Error('Unknown assignment');return {caseId:id,lengths:[...PENDULUM_CASES[id].lengths],ppe:false,mounted:false,length:null,run:null,readings:[],reported:null,records:[]}}
export function pendulumAnalysis(s){if(s.readings.length!==3)return null;const sum=s.readings.reduce((n,r)=>n+r.length*(r.time/10)**2,0),den=s.readings.reduce((n,r)=>n+r.length**2,0),slope=sum/den;const estimates=s.readings.map(r=>4*Math.PI**2*r.length/(r.time/10)**2);return {slope:round(slope),gravity:round(4*Math.PI**2/slope,3),halfRange:round((Math.max(...estimates)-Math.min(...estimates))/2,3),simulationOnly:true}}
export function pendulumAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Virtual station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.run||s.readings.length)return 'Pendulum already mounted';s.mounted=true;return 'Virtual pendulum mounted'}
 if(/^length:(?:0\.\d{1,2}|1)$/.test(id)){const length=Number(id.slice(7));if(!s.mounted||s.run||s.readings.length>=3||length!==s.lengths[s.readings.length])return 'Use assigned length in order';s.length=length;return 'Virtual length selected'}
 if(id==='release'){if(!s.mounted||s.length===null||s.run||s.readings.length>=3||s.length!==s.lengths[s.readings.length])return 'Set assigned length first';const time=round(10*2*Math.PI*Math.sqrt(s.length/PENDULUM_CASES[s.caseId].g),2);s.run={length:s.length,cycles:10,time};return 'Virtual timing available'}
 if(id==='measure'){if(!s.run)return 'Release pendulum first';s.readings.push({...s.run,period:round(s.run.time/10,3),periodSquared:round((s.run.time/10)**2)});s.run=null;s.length=null;return 'Observation captured'}
 if(/^calculate:\d{1,2}(?:\.\d{1,3})?$/.test(id)){const v=Number(id.slice(10));if(s.readings.length!==3||v>20)return 'Complete three trials';s.reported=v;return 'Gravity estimate entered'}
 if(id==='record'){if(s.reported===null||s.readings.length!==3)return 'Complete notebook';s.records.push({simulationOnly:true,observations:s.readings.map(r=>({...r})),reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function pendulumAssessment(s){const a=pendulumAnalysis(s),checks={safety:s.ppe,mount:s.mounted,first:s.readings.length>=1,second:s.readings.length>=2,third:s.readings.length===3,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.gravity)<=.08},weights={safety:10,mount:10,first:15,second:15,third:15,calculation:35};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function pendulumGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount virtual pendulum.';if(s.run)return 'Capture timing for ten oscillations.';if(s.readings.length<3)return s.length===null?'Select '+s.lengths[s.readings.length]+' m.':'Release the virtual pendulum.';if(s.reported===null)return 'Find the slope of T² versus length through the origin; g = 4π² / slope.';return 'Save observation.'}
export function pendulumStudentState(s){const {caseId,...visible}=s;return visible}
