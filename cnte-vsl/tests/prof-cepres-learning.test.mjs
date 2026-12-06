import assert from 'node:assert/strict';
import {learningQuestion,checkKnowledge,createLocalNarrator} from '../src/profCepresLearning.js';
const labs=['quantitative-chemistry','instrument-concept','quality-concept','animal-concept','human-concept','micro-concept','environment','anatomy','ecology','genetics','division','histology','cell','electronics','cooling','induction','fluid','wave','energy','spring','pendulum','incline','optics','gravimetry','polarimetry','chromatography','electrochemistry','spectrophotometry','refractometry','density','dilution','advanced-titration','thermal','water','introductory-titration','physics','plant','engineering','irrigation','training-engineering','training-medical','training-tvet'];
for(const lab of labs){
 const q=learningQuestion(lab);assert.ok(q.prompt&&q.hint);assert.equal(new Set(q.options).size,3);
 for(let i=0;i<3;i++){const result=checkKnowledge(lab,i);assert.equal(result.correct,i===q.correct);assert.match(result.feedback,i===q.correct?/Correct/:/Review the concept/)}
 assert.equal(learningQuestion(lab,false),null);assert.equal(checkKnowledge(lab,q.correct,false),null);
 assert.equal(checkKnowledge(lab,-1),null);assert.equal(checkKnowledge(lab,3),null);assert.equal(checkKnowledge(lab,'1'),null);
 q.options[0]='changed';assert.notEqual(learningQuestion(lab).options[0],'changed');
}
assert.equal(learningQuestion('missing'),null);
let played=[],cancelled=0,errors=0;
const remote={localService:false,lang:'en-US'},local={localService:true,lang:'en-GB'};
const engine={getVoices:()=>[remote,local],speak:u=>played.push(u),cancel:()=>cancelled++};
const narrator=createLocalNarrator(engine,text=>({text}));
assert.equal(narrator.speak('Objective'),true);assert.equal(played[0].voice,local);assert.equal(played[0].text,'Objective');
assert.equal(narrator.speak('Concept',()=>errors++),true);assert.equal(cancelled,1);
played[1].onerror();assert.equal(errors,1);narrator.stop();assert.equal(cancelled,1);
assert.equal(narrator.speak('Question'),true);narrator.stop();assert.equal(cancelled,2);narrator.stop();assert.equal(cancelled,2);
assert.equal(createLocalNarrator({...engine,getVoices:()=>[remote]},text=>({text})).speak('Text'),false);
assert.equal(createLocalNarrator(null,null).speak('Text'),false);
assert.equal(createLocalNarrator({...engine,speak:()=>{throw Error('Unavailable')}},text=>({text})).speak('Text'),false);
console.log('Prof. CEPRES learning passed: 14 questions, correction and review, denied guidance, local-only narration and cancellation.');
