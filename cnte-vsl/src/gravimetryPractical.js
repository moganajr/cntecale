/** Synthetic moisture-loss mass model; no real drying or certified measurements. */
export const GRAV_CASES=Object.freeze({'mass-a':10,'mass-b':20,'mass-c':35});
export const GRAV_ASSIGNMENTS=Object.freeze(Object.keys(GRAV_CASES).map(id=>Object.freeze({id,prompt:'Check the virtual balance, capture empty and initial mass readings, observe the simulated mass change through three stages, and report percentage mass loss.'})));
const round=(n,d=3)=>Number(n.toFixed(d));
export function newGravRoom(id='mass-a'){if(!Object.hasOwn(GRAV_CASES,id))throw Error('Unknown sample');return {caseId:id,sampleLabel:'Synthetic sample '+id.slice(-1).toUpperCase(),ppe:false,reference:null,container:false,tare:null,loaded:false,wet:null,stage:0,dry:[],reported:null,records:[]}}
export function gravAnalysis(s){if(s.tare===null||s.wet===null||s.dry.length!==3)return null;const wet=s.wet-s.tare,dry=s.dry.at(-1)-s.tare,loss=wet-dry,u=.001/Math.sqrt(12),resolutionUncertainty=u*Math.hypot(100*dry/(wet*wet),100/wet,100*loss/(wet*wet));return {wet:round(wet),dry:round(dry),loss:round(loss),percentage:round(100*loss/wet,2),lastChange:round(Math.abs(s.dry.at(-1)-s.dry.at(-2))),resolutionUncertainty:round(resolutionUncertainty,4),simulationOnly:true}}
export function gravAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid operation');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='reference'){if(s.container)return 'Clear balance first';s.reference=20;return 'Synthetic reference captured'}
 if(id==='container'){if(s.reference===null||s.container)return 'Reference check required';s.container=true;return 'Virtual dish positioned'}
 if(id==='tare'){if(!s.container||s.loaded||s.tare!==null)return 'Empty dish required';s.tare=12.5;return 'Empty dish mass recorded'}
 if(id==='load'){if(s.tare===null||s.loaded)return 'Empty dish reading required';s.loaded=true;return 'Synthetic sample positioned'}
 if(id==='measure'){if(!s.loaded)return 'Sample required';if(s.wet===null){s.wet=17.5;return 'Initial mass captured'}if(s.stage!==s.dry.length+1||s.stage>3)return 'Advance virtual stage first';const final=17.5-5*GRAV_CASES[s.caseId]/100;s.dry.push(round(final+[.25,.005,0][s.stage-1]));return 'Stage mass captured'}
 if(id==='advance'){if(s.wet===null||s.stage!==s.dry.length||s.stage>=3)return 'Capture current reading first';s.stage++;return 'Synthetic mass-change stage advanced'}
 if(/^calculate:\d{1,3}(?:\.\d{1,2})?$/.test(id)){const v=Number(id.slice(10));if(s.dry.length!==3||v>100)return 'Complete all readings';s.reported=v;return 'Percentage entered'}
 if(id==='record'){if(s.reported===null||s.dry.length!==3)return 'Complete notebook';s.records.push({simulationOnly:true,sample:s.sampleLabel,reference:s.reference,empty:s.tare,initial:s.wet,stages:[...s.dry],reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function gravAssessment(s){const a=gravAnalysis(s),checks={safety:s.ppe,reference:s.reference!==null,empty:s.tare!==null,initial:s.wet!==null,stages:s.dry.length===3,stable:!!a&&a.lastChange<=.01,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.percentage)<=.2},weights={safety:10,reference:15,empty:15,initial:15,stages:20,stable:10,calculation:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function gravGuide(s){if(!s.ppe)return 'Prepare the station.';if(s.reference===null)return 'Check the synthetic balance reference.';if(!s.container)return 'Position the empty dish.';if(s.tare===null)return 'Record the empty dish mass.';if(!s.loaded)return 'Position the synthetic sample.';if(s.wet===null)return 'Capture the initial mass.';if(s.stage===s.dry.length&&s.stage<3)return 'Advance the simulated mass-change stage.';if(s.dry.length<3)return 'Capture this stage mass.';if(s.reported===null)return 'Calculate 100 × (initial gross mass − final gross mass) / (initial gross mass − empty dish mass).';return 'Save the observation.'}
export function gravStudentState(s){const {caseId,...visible}=s;return visible}
