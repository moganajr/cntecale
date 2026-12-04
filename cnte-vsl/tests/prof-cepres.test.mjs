import assert from 'node:assert/strict';
import {instructorLesson} from '../src/profCepres.js';
for(const lab of ['quantitative-chemistry','density','dilution','advanced-titration','thermal']){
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
console.log('Prof. CEPRES instructional cards passed: five activities, formative indicators, missing evidence and disabled guidance.');
