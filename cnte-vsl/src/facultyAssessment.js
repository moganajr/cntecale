import {qualityRoom} from './qualityAnalytics.js';
/** Faculty dashboard: authorized classroom snapshots only. No learner identifiers retained in summaries. */
export const FACULTY_LABS=Object.freeze({'quantitative-chemistry':'Standard solution preparation',density:'Density measurement',dilution:'Solution dilution','advanced-titration':'Repeated-trial titration',thermal:'Water calorimetry',electronics:'Virtual electronics',cooling:'Thermal physics',induction:'Electromagnetic induction',fluid:'Hydrostatics and buoyancy',wave:'Standing waves and sound',energy:'Conservation of energy',spring:'Springs and elasticity',pendulum:'Simple pendulum',incline:'Inclined-plane mechanics',optics:'Geometrical optics',gravimetry:'Virtual moisture-loss gravimetry',polarimetry:'Virtual polarimetry',chromatography:'Virtual paper chromatography',electrochemistry:'pH and conductivity comparison',spectrophotometry:'Visible-light spectrophotometry',refractometry:'Sucrose refractometry',water:'Clean-water measurement',chemistry:'Introductory titration',physics:'Physics circuits','animal-concept':'Comparative animal biology','human-concept':'Human anatomy and physiology','micro-concept':'General microbiology concepts',environment:'Environmental biology and ecosystem assessment',anatomy:'Plant anatomy and physiology',ecology:'Ecology and population dynamics',genetics:'Genetics and inheritance',division:'Cell division illustrations',histology:'Plant and animal histology',cell:'Cell biology microscopy',plant:'Prepared plant microscopy',engineering:'Mechanical workshop',irrigation:'Agricultural water-flow trainer','training-engineering':'Dimensional measurement','training-medical':'Inert equipment orientation','math-concept':'Laboratory mathematics and data interpretation','ethics-concept':'Laboratory safety and professional ethics','inventory-concept':'Laboratory inventory and resource management','records-concept':'Medical laboratory records and information management','instrument-concept':'Medical equipment and instrumentation','quality-concept':'Medical QA and QC concepts','training-tvet':'Component alignment'});
export const FACULTY_KEY='cnte-vsl-faculty-room-list-v1';
export function validFacultyIdentity(i){return i?.role==='lecturer'&&typeof i.token==='string'&&i.token.length>0&&/^[A-F0-9]{8}$/.test(i.room)&&Object.hasOwn(FACULTY_LABS,i.spatialLab);}
export function readFacultyRooms(storage){try{const rows=JSON.parse(storage.getItem(FACULTY_KEY)||'[]');return Array.isArray(rows)?rows.filter(validFacultyIdentity).slice(0,20):[]}catch{return []}}
export function rememberFacultyRoom(storage,identity){
 if(!validFacultyIdentity(identity))throw Error('Join a classroom as a lecturer first.');
 const rows=readFacultyRooms(storage).filter(r=>r.room!==identity.room);
 if(rows.length>=20)throw Error('Remove a classroom before adding another.');
 const next=[...rows,{role:'lecturer',room:identity.room,token:identity.token,spatialLab:identity.spatialLab}];storage.setItem(FACULTY_KEY,JSON.stringify(next));return next;
}
export function forgetFacultyRoom(storage,room){const next=readFacultyRooms(storage).filter(r=>r.room!==room);storage.setItem(FACULTY_KEY,JSON.stringify(next));return next;}
export function summarizeFacultyRoom(room,model){
 if(!/^[A-F0-9]{8}$/.test(room)||!model?.config||!Object.hasOwn(FACULTY_LABS,model.config.lab)||!Array.isArray(model.learners))throw Error('Authorized examination configuration required.');
 const counts={learners:model.learners.length,attempts:0,active:0,submitted:0,approved:0,returned:0,approvedPassed:0,approvedScore:0};
 for(const learner of model.learners){if(!Array.isArray(learner.attempts))throw Error('Invalid examination roster');for(const a of learner.attempts){
  counts.attempts++;
  if(a.status==='active')counts.active++;
  else if(a.status==='submitted')counts.submitted++;
  else if(a.status==='reviewed'){
   if(a.review?.decision==='approved'){const score=a.assessment?.score;if(!Number.isFinite(score)||score<0||score>100||typeof a.assessment.passed!=='boolean')throw Error('Invalid approved assessment');counts.approved++;counts.approvedScore+=score;counts.approvedPassed+=Number(a.assessment.passed);}
   else if(a.review?.decision==='returned')counts.returned++;
  }else throw Error('Invalid attempt status');
 }}
 return {room,lab:model.config.lab,mode:model.config.mode,persistent:!!model.persistent,...counts,quality:qualityRoom(model)};
}
export function combineFacultyRooms(rows){
 const result={classrooms:rows.length,learners:0,attempts:0,active:0,submitted:0,approved:0,returned:0,approvedPassed:0,approvedScore:0};
 for(const row of rows)for(const key of Object.keys(result))if(key!=='classrooms')result[key]+=row[key];
 return {...result,mean:result.approved?result.approvedScore/result.approved:null,passRate:result.approved?100*result.approvedPassed/result.approved:null};
}
