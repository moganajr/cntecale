/** Synthetic paper chromatograms of fictional food-color mixtures, not real analytical data. */
export const CHROMA_CASES=Object.freeze({'color-a':Object.freeze([.25,.75]),'color-b':Object.freeze([.375,.625]),'color-c':Object.freeze([.125,.875])});
export const CHROMA_ASSIGNMENTS=Object.freeze(Object.keys(CHROMA_CASES).map(id=>Object.freeze({id,prompt:'Develop the assigned fictional food-color chromatogram, mark the final front, record both migration distances and calculate the two Rf values.'})));
const round=(n,d=2)=>Number(n.toFixed(d));
export function newChromaRoom(id='color-a'){if(!Object.hasOwn(CHROMA_CASES,id))throw Error('Unknown sample');return {caseId:id,sampleLabel:'Synthetic mixture '+id.slice(-1).toUpperCase(),ppe:false,baseline:false,spotted:false,loaded:false,front:0,bands:[],marked:false,observed:null,reported:null,records:[]}}
export function chromaAnalysis(s){if(!s.marked||s.front<=0)return null;return {front:s.front,bands:[...s.bands],rf:s.bands.map(v=>round(v/s.front,3)),simulationOnly:true}}
export function chromaAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual operation');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='baseline'){if(s.loaded||s.spotted)return 'Baseline unavailable';s.baseline=true;return 'Virtual baseline marked'}
 if(id==='spot'){if(!s.baseline||s.loaded)return 'Baseline required';s.spotted=true;return 'Synthetic mixture applied'}
 if(id==='load'){if(!s.spotted||s.loaded||s.front)return 'Prepared strip required';s.loaded=true;return 'Virtual strip positioned'}
 if(id==='develop'){if(!s.loaded||s.front>=8||s.marked)return 'Development unavailable';s.front+=2;s.bands=CHROMA_CASES[s.caseId].map(v=>round(v*s.front));return 'Virtual separation advanced'}
 if(id==='mark'){if(!s.loaded||s.front!==8)return 'Complete simulated development';s.marked=true;s.loaded=false;return 'Final front marked'}
 if(/^measure:\d(?:\.\d{1,2})?:\d(?:\.\d{1,2})?:\d(?:\.\d{1,2})?$/.test(id)){if(!s.marked)return 'Mark the front first';const [,front,low,high]=id.split(':').map(Number);if(front<=0||front>9||low>high||high>front)return 'Distances outside the strip';s.observed={front,low,high};return 'Distances recorded'}
 if(/^calculate:\d(?:\.\d{1,3})?:\d(?:\.\d{1,3})?$/.test(id)){if(!s.observed)return 'Record distances first';const [,low,high]=id.split(':').map(Number);if(low>1||high>1||low>high)return 'Rf outside range';s.reported={low,high};return 'Rf values entered'}
 if(id==='record'){if(!s.reported||!s.observed)return 'Complete notebook';s.records.push({simulationOnly:true,sample:s.sampleLabel,front:s.front,bands:[...s.bands],observed:{...s.observed},reported:{...s.reported}});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function chromaAssessment(s){const a=chromaAnalysis(s),o=s.observed,r=s.reported,checks={safety:s.ppe,baseline:s.baseline,spot:s.spotted,development:s.front===8,mark:s.marked,measurement:!!a&&!!o&&Math.abs(o.front-s.front)<=.1&&Math.abs(o.low-s.bands[0])<=.1&&Math.abs(o.high-s.bands[1])<=.1,calculation:!!a&&!!r&&s.records.length===1&&Math.abs(r.low-a.rf[0])<=.015&&Math.abs(r.high-a.rf[1])<=.015},weights={safety:10,baseline:10,spot:10,development:20,mark:10,measurement:20,calculation:20};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function chromaGuide(s){if(!s.ppe)return 'Prepare the virtual station.';if(!s.baseline)return 'Mark the origin line.';if(!s.spotted)return 'Apply the fictional mixture.';if(!s.loaded&&!s.marked)return 'Position the prepared strip.';if(s.front<8)return 'Advance the simulated front.';if(!s.marked)return 'Mark the final front.';if(!s.observed)return 'Measure from the baseline to the front and band centers.';if(!s.reported)return 'Divide each band distance by the front distance.';return 'Save the observation.'}
export function chromaStudentState(s){const {caseId,...visible}=s;return visible}
