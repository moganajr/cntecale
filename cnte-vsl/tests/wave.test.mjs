import assert from 'node:assert/strict';
import {WAVE_CASES,WAVE_ASSIGNMENTS,newWaveRoom,waveAction,waveAnalysis,waveAssessment,waveStudentState} from '../src/wavePractical.js';
import {SPATIAL_EXAM_ADAPTERS} from '../live-server/spatialExamAdapters.js';
import {createPracticalExamEngine,DEFAULT_RUBRIC} from '../live-server/practicalExamEngine.js';
const steps=v=>['ppe','mount','amplitude:0.04',...[1,2,3].flatMap(n=>['harmonic:'+n,'frequency:'+Number((n*v/2.4).toFixed(1)),'release','measure'])];
for(const [id,v] of Object.entries(WAVE_CASES)){const s=newWaveRoom(id);waveAction(s,'measure');assert.equal(s.readings.length,0);for(const step of steps(v))waveAction(s,step);const a=waveAnalysis(s);assert.equal(a.speed,v);assert.equal(a.halfRange,0);for(const r of s.readings)assert.equal(r.nodes.length,r.harmonic+1);waveAction(s,'calculate:'+a.speed);waveAction(s,'record');assert.equal(waveAssessment(s).score,100);assert.equal(waveStudentState(s).caseId,undefined);waveAction(s,'record');assert.equal(s.records.length,1)}
const off=newWaveRoom();for(const step of ['ppe','mount','harmonic:1','frequency:6','release'])waveAction(off,step);assert.equal(off.run,null);
const wrong=newWaveRoom();for(const step of [...steps(2.4),'calculate:9','record'])waveAction(wrong,step);assert.equal(waveAssessment(wrong).score,65);
let seq=0;const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock:()=>100000,choose:()=>2,id:()=>String(++seq)});
engine.register({id:'wave',lab:'wave',mode:'examination',durationMinutes:10,attemptLimit:1,assignments:WAVE_ASSIGNMENTS,rubric:DEFAULT_RUBRIC});
const a=engine.start('wave','student');assert.equal(a.assignment.id,'wave-c');for(const action of [...steps(4.8),'calculate:4.8','record'])assert.equal(engine.perform(a.id,{id:action}).feedback,null);assert.equal(engine.submit(a.id).assessment.score,100);assert.equal(engine.review(a.id,{facultyId:'faculty',decision:'approved'}).assessment.score,100);
console.log('Wave passed: three virtual media, resonant harmonics, node spacing, wave speed and faculty review.');
