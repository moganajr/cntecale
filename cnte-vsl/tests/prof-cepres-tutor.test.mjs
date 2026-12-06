import assert from 'node:assert/strict';
import {instructorLesson} from '../src/profCepres.js';
import {resolveTutorTopic,answerTutorQuestion,recommendLearning,tutorTopics} from '../src/profCepresTutor.js';
const labs=['quantitative-chemistry','math-concept','ethics-concept','inventory-concept','records-concept','instrument-concept','quality-concept','animal-concept','human-concept','micro-concept','environment','anatomy','ecology','genetics','division','histology','cell','electronics','cooling','induction','fluid','wave','energy','spring','pendulum','incline','optics','gravimetry','polarimetry','chromatography','electrochemistry','spectrophotometry','refractometry','density','dilution','advanced-titration','thermal','water','introductory-titration','physics','plant','engineering','irrigation','training-engineering','training-medical','training-tvet'];
for(const laboratory of labs){
 const lesson=instructorLesson(laboratory,{checks:{safety:true,calibration:false}},true),progress={step:0,attempts:0,answered:false};
 const answer=question=>answerTutorQuestion({laboratory,question,lesson,progress});
 assert.equal(answer('Explain the concept'),lesson.principle);
 assert.equal(answer('What am I learning?'),lesson.objective);
 assert.match(answer('What is my progress?'),/1 of 2/);
 assert.match(answer('Why does evidence matter?'),/Recorded observations/);
 assert.match(answer('What should I review?'),/Begin with the learning objective/);
 assert.equal(recommendLearning(lesson,progress).kind,'objective');
 assert.equal(recommendLearning(lesson,{step:1}).kind,'concept');
 assert.equal(recommendLearning(lesson,{step:2}).kind,'check');
 assert.equal(recommendLearning(lesson,{step:2,attempts:1}).step,1);
 assert.match(recommendLearning(lesson,{step:2,attempts:2,answered:true}).text,/Calibration/);
 assert.equal(recommendLearning({...lesson,competencies:[]},{answered:true}).kind,'reflect');
 assert.equal(recommendLearning(lesson,progress,false),null);
 assert.equal(answerTutorQuestion({laboratory,question:'concept',lesson,progress,allowed:false}),null);
 assert.match(answer('unrelated arbitrary question'),/only the listed/);
}
assert.equal(resolveTutorTopic('WHAT IS DENSITY?','density'),'concept');
assert.equal(resolveTutorTopic('what is density','thermal'),null);
assert.equal(resolveTutorTopic('  How   am I doing?  ','thermal'),'progress');
assert.equal(resolveTutorTopic('x'.repeat(161),'thermal'),null);
assert.equal(resolveTutorTopic(null,'thermal'),null);
assert.equal(tutorTopics.length,5);
console.log('Prof. CEPRES tutor passed: 14 subject contexts, bounded local questions, progress, adaptive review, next competency and guidance denial.');
