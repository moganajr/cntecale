/** Prepared nonclinical synthetic diagrams only; no live material or specimen preparation. */
export const CELL_CASES=Object.freeze({'leaf-cell':Object.freeze({kind:'leaf',labels:Object.freeze(['wall','nucleus','chloroplast']),divisions:6}),'root-cell':Object.freeze({kind:'root',labels:Object.freeze(['wall','nucleus','vacuole']),divisions:5}),'animal-cell':Object.freeze({kind:'animal',labels:Object.freeze(['membrane','nucleus','mitochondrion']),divisions:4})});
export const CELL_ASSIGNMENTS=Object.freeze(Object.keys(CELL_CASES).map(id=>Object.freeze({id,prompt:'Inspect an assigned synthetic cell diagram, bring its virtual image into focus, identify three markers and estimate width from the displayed scale.'})));
const terms=['wall','membrane','nucleus','chloroplast','vacuole','mitochondrion'];
export function newCellRoom(id='leaf-cell'){if(!Object.hasOwn(CELL_CASES,id))throw Error('Unknown diagram');return {caseId:id,kind:CELL_CASES[id].kind,ppe:false,mounted:false,magnification:null,focus:0,observed:false,identifications:[null,null,null],scale:null,reported:null,records:[]}}
export function cellAnalysis(s){if(!s.observed||!s.scale)return null;return {width:s.scale.divisions*s.scale.unit,simulationOnly:true}}
export function cellAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Prepared virtual diagram mounted'}
 if(/^magnification:(10|40)$/.test(id)){if(!s.mounted||s.observed)return 'Magnification unavailable';const v=Number(id.slice(14));if(v===40&&s.magnification!==10)return 'Begin with overview';s.magnification=v;s.focus=0;return 'Virtual view selected'}
 if(/^focus:[0-4]$/.test(id)){if(!s.magnification||s.observed)return 'Focus unavailable';s.focus=Number(id.slice(6));return 'Diagram focus adjusted'}
 if(id==='measure'){if(s.magnification!==40||s.focus!==3||s.observed)return 'Bring the displayed diagram into focus';s.observed=true;s.scale={divisions:CELL_CASES[s.caseId].divisions,unit:10};return 'Diagram observation captured'}
 if(/^identify:[123]:[a-z]+$/.test(id)){const [,i,term]=id.split(':');if(!s.observed||!terms.includes(term))return 'Select a visible marker';s.identifications[Number(i)-1]=term;return 'Identification entered'}
 if(/^calculate:\d{1,3}(?:\.\d{1,2})?$/.test(id)){const v=Number(id.slice(10));if(!s.observed||v>200)return 'Capture scale first';s.reported=v;return 'Width estimate entered'}
 if(id==='record'){if(!s.observed||s.identifications.some(v=>!v)||s.reported===null)return 'Complete notebook';s.records.push({simulationOnly:true,diagram:s.kind,identifications:[...s.identifications],scale:{...s.scale},reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function cellAssessment(s){const a=cellAnalysis(s),c=CELL_CASES[s.caseId],checks={safety:s.ppe,mount:s.mounted,focus:s.observed,marker1:s.records.length===1&&s.identifications[0]===c.labels[0],marker2:s.records.length===1&&s.identifications[1]===c.labels[1],marker3:s.records.length===1&&s.identifications[2]===c.labels[2],width:!!a&&s.records.length===1&&Math.abs(s.reported-a.width)<=1},weights={safety:10,mount:10,focus:20,marker1:15,marker2:15,marker3:15,width:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function cellGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount prepared diagram.';if(!s.observed){if(s.magnification!==40)return s.magnification===10?'Select detailed diagram view.':'Select overview.';return 'Adjust diagram focus until the cell boundaries are clear.'}if(s.identifications.some(v=>!v))return 'Identify the three numbered structures.';if(s.reported===null)return 'Multiply the illustrated scale divisions by 10 micrometres.';return 'Save observation.'}
export function cellStudentState(s){const {caseId,...visible}=s;return visible}
