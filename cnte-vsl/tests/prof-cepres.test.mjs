import assert from 'node:assert/strict';
import {instructorLesson} from '../src/profCepres.js';
for(const lab of ['quantitative-chemistry','math-concept','ethics-concept','inventory-concept','records-concept','instrument-concept','quality-concept','animal-concept','human-concept','micro-concept','environment','anatomy','ecology','genetics','division','histology','cell','electronics','cooling','induction','fluid','wave','energy','spring','pendulum','incline','optics','gravimetry','polarimetry','chromatography','electrochemistry','spectrophotometry','refractometry','density','dilution','advanced-titration','thermal']){
 assert.equal(instructorLesson(lab,{checks:{safety:true}},false),null);
 const lesson=instructorLesson(lab,{checks:{safety:true,calibration:false}},true);
 assert.ok(lesson.title&&lesson.objective&&lesson.principle&&lesson.demo);
 assert.equal(lesson.completed,1);
 assert.deepEqual(lesson.competencies,[{label:'Safety',complete:true},{label:'Calibration',complete:false}]);
}
assert.equal(instructorLesson('unknown',{},true),null);
assert.deepEqual(instructorLesson('thermal',null,true).competencies,[]);
assert.equal(instructorLesson('advanced-titration',{components:{safety:15,repeatability:0,analysis:10}},true).completed,2);
assert.equal(instructorLesson('thermal',{checks:{unknown:true,safety:false}},true).completed,0);
const cases=[
 ['water',{apparatus:15,preparation:0,transfer:0,target:0,reading:0,cleanup:0}],
 ['introductory-titration',{safety:10,assembly:0,sample:0,reference:0,indicator:0,inspection:0,dispensing:0,recording:0,reading:0,endpoint:0}],
 ['physics',{safety:15,preparation:0,connections:0,series:0,parallel:0,isolation:0,interpretation:0}],
 ['plant',{safety:15,preparation:0,slide:0,light:0,onion:0,leaf:0,interpretation:0}],
 ['engineering',{safety:15,assembly:0,measurement:0,stopping:0,interpretation:0}],
 ['irrigation',{safety:15,assembly:0,low:0,high:0,interpretation:0}],
 ['training-engineering',{'Inspect the first workpiece':true,'Match and record the first dimension':false,'Match and record the second dimension':false}],
 ['training-medical',{'Identify the display':true,'Identify the control panel':false,'Identify the housing':false,'Identify the support stand':false}],
 ['training-tvet',{'Move the component':true,'Align the component with the fixture':false,'Confirm the fit':false}]
];
for(const [lab,rubric] of cases){
 const lesson=instructorLesson(lab,{rubric},true);
 assert.ok(lesson.title&&lesson.objective&&lesson.principle&&lesson.demo);
 assert.equal(lesson.competencies.length,Object.keys(rubric).length,lab);
 assert.equal(lesson.completed,1,lab);
 assert.equal(instructorLesson(lab,{rubric},false),null);
}
for(const lab of ['engineering','irrigation'])assert.equal(instructorLesson(lab,{rubric:{baseline:15,inspection:0,diagnosis:0,replacement:0,retest:0}},true).competencies.length,5);
console.log('Prof. CEPRES instructional cards passed: 14 activities, formative checks and rubric indicators, missing evidence and disabled guidance.');
