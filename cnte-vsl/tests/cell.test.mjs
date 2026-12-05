import assert from 'node:assert/strict';
import {CELL_CASES,CELL_ASSIGNMENTS,newCellRoom,cellAction,cellAnalysis,cellAssessment,cellStudentState} from '../src/cellPractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=['ppe','mount','magnification:10','magnification:40','focus:3','measure'];
for(const [id,c] of Object.entries(CELL_CASES)){const s=newCellRoom(id);cellAction(s,'measure');assert.equal(s.observed,false);for(const step of steps)cellAction(s,step);assert.equal(cellAnalysis(s).width,c.divisions*10);for(const [i,label] of c.labels.entries())cellAction(s,'identify:'+(i+1)+':'+label);cellAction(s,'calculate:'+cellAnalysis(s).width);cellAction(s,'record');assert.equal(cellAssessment(s).score,100);assert.equal(cellStudentState(s).caseId,undefined);cellAction(s,'record');assert.equal(s.records.length,1)}
const wrong=newCellRoom();for(const step of [...steps,'identify:1:nucleus','identify:2:wall','identify:3:vacuole','calculate:1','record'])cellAction(wrong,step);assert.equal(cellAssessment(wrong).score,40);
const off=newCellRoom();for(const step of ['ppe','mount','magnification:40','focus:3','measure'])cellAction(off,step);assert.equal(off.observed,false);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'cell',lab:'cell',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:CELL_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('cell','student');assert.equal(a.assignment.id,'animal-cell');for(const action of [...steps,'identify:1:membrane','identify:2:nucleus','identify:3:mitochondrion','calculate:40','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Cell biology passed: three prepared synthetic diagrams, focus gates, structure identification, scale measurement and faculty review.');
