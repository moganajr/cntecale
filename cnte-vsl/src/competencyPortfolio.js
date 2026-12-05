import {FACULTY_LABS} from './facultyAssessment.js';
export const PORTFOLIO_KEY='cnte-vsl-student-portfolio-rooms-v1';
export function validStudent(i){return i?.role==='student'&&typeof i.token==='string'&&i.token.length>0&&/^[A-F0-9]{8}$/.test(i.room)&&typeof i.id==='string'&&i.id.length>0&&typeof i.name==='string'&&i.name.trim().length>=2&&Object.hasOwn(FACULTY_LABS,i.spatialLab);}
export function readPortfolioRooms(storage,name){try{const all=JSON.parse(storage.getItem(PORTFOLIO_KEY)||'[]');return Array.isArray(all)?all.filter(i=>validStudent(i)&&i.name===name).slice(0,20):[]}catch{return []}}
export function rememberPortfolioRoom(storage,identity){
 if(!validStudent(identity))throw Error('Join a classroom as a student first.');
 const rooms=readPortfolioRooms(storage,identity.name).filter(r=>r.room!==identity.room);
 if(rooms.length>=20)throw Error('Remove one classroom before adding another.');
 const next=[...rooms,{role:'student',room:identity.room,token:identity.token,id:identity.id,name:identity.name,spatialLab:identity.spatialLab}];storage.setItem(PORTFOLIO_KEY,JSON.stringify(next));return next;
}
export function forgetPortfolioRoom(storage,name,room){const rooms=readPortfolioRooms(storage,name).filter(r=>r.room!==room);storage.setItem(PORTFOLIO_KEY,JSON.stringify(rooms));return rooms;}
export function portfolioRecords(identity,report){
 if(!validStudent(identity)||report?.schema!==1||report.pilot!==true||report.room!==identity.room||!Object.hasOwn(FACULTY_LABS,report.laboratory)||!Array.isArray(report.records))throw Error('Invalid classroom evidence');
 const seen=new Set();return report.records.map(r=>{
  if(r.learnerId!==identity.id||r.learnerName!==identity.name||r.review?.decision!=='approved'||typeof r.attemptId!=='string'||seen.has(r.attemptId)||!Number.isFinite(r.assessment?.score)||r.assessment.score<0||r.assessment.score>100||typeof r.assessment.passed!=='boolean'||!Number.isFinite(r.review.at)||typeof r.assignment?.prompt!=='string')throw Error('Invalid approved record');
  seen.add(r.attemptId);const rubricScore=r.review.rubricScore;if(rubricScore!==null&&(!Number.isFinite(rubricScore)||rubricScore<0||rubricScore>100))throw Error('Invalid faculty score');
  return {room:identity.room,lab:report.laboratory,attemptId:r.attemptId,attempt:r.number,learnerName:r.learnerName,mode:r.mode,assignment:r.assignment.prompt,score:r.assessment.score,passed:r.assessment.passed,facultyScore:rubricScore,competencyThreshold:r.review.competencyThreshold??null,competencyMet:r.review.competencyMet??null,reviewedAt:r.review.at,reviewer:r.review.facultyId,observationCount:Array.isArray(r.observations)?r.observations.length:0};
 });
}
export function summarizePortfolio(records){const labs=new Set(records.map(r=>r.lab)),passed=records.filter(r=>r.passed).length;return {activities:labs.size,approvedAttempts:records.length,passed,mean:records.length?records.reduce((sum,r)=>sum+r.score,0)/records.length:null};}
export function portfolioExport(name,records){return {format:'cnte-vsl-practical-portfolio-v1',pilot:true,institutionalIdentityVerified:false,learnerDisplayName:name,generatedAt:new Date().toISOString(),records:records.map(({room,...r})=>r),summary:summarizePortfolio(records)};}
