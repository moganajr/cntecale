/** Conceptual chromosome illustrations and invented icon-count data only. No live cells or experimental biology. */
export const DIVISION_CASES=Object.freeze({'cycle-a':Object.freeze({panels:Object.freeze(['prophase','metaphase','anaphase']),count:5}),'cycle-b':Object.freeze({panels:Object.freeze(['telophase','prophase','metaphase']),count:8}),'cycle-c':Object.freeze({panels:Object.freeze(['anaphase','telophase','prophase']),count:11})});
export const DIVISION_ASSIGNMENTS=Object.freeze(Object.keys(DIVISION_CASES).map(id=>Object.freeze({id,prompt:'Identify three stylized mitotic stages, distinguish the idealized outcome of meiosis, count the marked icons and calculate their percentage in the fictional dataset.'})));
const phases=['interphase','prophase','metaphase','anaphase','telophase'];
export function newDivisionRoom(id='cycle-a'){if(!Object.hasOwn(DIVISION_CASES,id))throw Error('Unknown synthetic assignment');const c=DIVISION_CASES[id];return {caseId:id,panels:[...c.panels],icons:Array.from({length:20},(_,i)=>(i*7+3)%20<c.count),ppe:false,mounted:false,magnification:null,focus:0,observed:false,classification:null,identifications:[null,null,null],count:null,reported:null,records:[]}}
export function divisionAnalysis(s){if(!s.observed)return null;const count=s.icons.filter(Boolean).length;return {count,percentage:count*5,simulationOnly:true}}
export function divisionAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='mount'){if(s.mounted)return 'Already mounted';s.mounted=true;return 'Prepared conceptual illustration mounted'}
 if(/^magnification:(10|40)$/.test(id)){if(!s.mounted||s.observed)return 'View unavailable';const v=Number(id.slice(14));if(v===40&&s.magnification!==10)return 'Begin with overview';s.magnification=v;s.focus=0;return 'View selected'}
 if(/^focus:[0-4]$/.test(id)){if(!s.magnification||s.observed)return 'Focus unavailable';s.focus=Number(id.slice(6));return 'Illustration focus adjusted'}
 if(id==='measure'){if(s.magnification!==40||s.focus!==3||s.observed)return 'Bring illustration into focus';s.observed=true;return 'Illustration captured'}
 if(/^classify:(two|four|eight)$/.test(id)){if(!s.observed)return 'Capture illustration first';s.classification=id.slice(9);return 'Conceptual comparison entered'}
 if(/^identify:[123]:[a-z]+$/.test(id)){const [,i,term]=id.split(':');if(!s.observed||!phases.includes(term))return 'Select visible panel';s.identifications[Number(i)-1]=term;return 'Identification entered'}
 if(/^count:(?:[0-9]|1[0-9]|20)$/.test(id)){if(!s.observed)return 'Capture illustration first';s.count=Number(id.slice(6));return 'Icon count entered'}
 if(/^calculate:\d{1,3}(?:\.\d{1,2})?$/.test(id)){const v=Number(id.slice(10));if(s.count===null||v>100)return 'Enter count first';s.reported=v;return 'Percentage entered'}
 if(id==='record'){if(!s.observed||!s.classification||s.identifications.some(v=>!v)||s.count===null||s.reported===null)return 'Complete notebook';s.records.push({simulationOnly:true,identifications:[...s.identifications],classification:s.classification,count:s.count,reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual action')
}
export function divisionAssessment(s){const a=divisionAnalysis(s),checks={safety:s.ppe,mount:s.mounted,focus:s.observed,comparison:s.records.length===1&&s.classification==='four',phase1:s.records.length===1&&s.identifications[0]===s.panels[0],phase2:s.records.length===1&&s.identifications[1]===s.panels[1],phase3:s.records.length===1&&s.identifications[2]===s.panels[2],count:!!a&&s.records.length===1&&s.count===a.count,percentage:!!a&&s.records.length===1&&Math.abs(s.reported-a.percentage)<=.5},weights={safety:5,mount:5,focus:10,comparison:15,phase1:10,phase2:10,phase3:10,count:15,percentage:20};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function divisionGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.mounted)return 'Mount conceptual illustration.';if(!s.observed){if(s.magnification!==40)return s.magnification===10?'Select detail.':'Select overview.';return 'Adjust illustrated focus.'}if(!s.classification||s.identifications.some(v=>!v))return 'Compare the conceptual division outcomes and identify the three stages.';if(s.count===null)return 'Count only the purple outlined icons in the fictional grid.';if(s.reported===null)return 'Divide the counted icons by 20 and multiply by 100.';return 'Save observation.'}
export function divisionStudentState(s){const {caseId,...visible}=s;return visible}
