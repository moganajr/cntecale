import assert from 'node:assert/strict';
import {learningQuestion,checkKnowledge,createLocalNarrator} from '../src/profCepresLearning.js';
import {createVoiceInstructions} from '../src/profCepresVoice.js';
const labs=['quantitative-chemistry','math-concept','ethics-concept','inventory-concept','records-concept','instrument-concept','quality-concept','animal-concept','human-concept','micro-concept','environment','anatomy','ecology','genetics','division','histology','cell','electronics','cooling','induction','fluid','wave','energy','spring','pendulum','incline','optics','gravimetry','polarimetry','chromatography','electrochemistry','spectrophotometry','refractometry','density','dilution','advanced-titration','thermal','water','introductory-titration','physics','plant','engineering','irrigation','training-engineering','training-medical','training-tvet'];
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
let allowed=true,spoken=[],stops=0,status='';
const voice=createVoiceInstructions({isAllowed:()=>allowed,narrator:{speak:t=>{spoken.push(t);return true},stop:()=>stops++},report:t=>status=t});
const lesson={title:'Virtual ledger',objective:'Recognize a missing field.',principle:'Preserve the original record.'};
voice.update(lesson,'Inspect the fictional record.');assert.equal(spoken.length,0);
assert.equal(voice.readIntroduction(),true);assert.match(spoken[0],/Virtual ledger/);
assert.equal(voice.setAutomatic(true),true);assert.equal(spoken.at(-1),'Inspect the fictional record.');
voice.update(lesson,'Inspect the fictional record.');assert.equal(spoken.length,2);
voice.update(lesson,'Compare the fictional entries.');assert.equal(spoken.length,3);
voice.stop();assert.equal(voice.automatic,false);assert.equal(status,'Voice instructions stopped.');
voice.update(lesson,'Review the invented ledger.');assert.equal(spoken.length,3);
voice.readInstruction();assert.equal(spoken.at(-1),'Review the invented ledger.');
allowed=false;voice.update(lesson,'Hidden guidance');assert.equal(voice.automatic,false);assert.equal(voice.readIntroduction(),false);assert.equal(voice.readInstruction(),false);assert.equal(voice.setAutomatic(true),false);assert.equal(spoken.length,4);assert.ok(stops>=2);
allowed=true;voice.update(lesson,'Fresh practice');assert.equal(spoken.length,4);assert.equal(voice.automatic,false);
console.log('Prof. CEPRES learning passed: knowledge checks, correction and review, local-only narration, opt-in step instructions, cancellation and examination guidance gates.');
