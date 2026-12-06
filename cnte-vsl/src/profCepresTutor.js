/** Local, bounded educational tutor. It answers approved topics only. */
export const tutorTopics=Object.freeze([
 ['objective','What am I learning?'],
 ['concept','Explain the concept'],
 ['evidence','Why does evidence matter?'],
 ['progress','What is my progress?'],
 ['review','What should I review?']
]);
const aliases={
 objective:['what am i learning','learning objective','objective','what is the objective'],
 concept:['explain the concept','concept','explain this concept','what is the concept','why this matters'],
 evidence:['why does evidence matter','evidence','why record observations','why is measurement important'],
 progress:['what is my progress','progress','how am i doing','how much have i completed'],
 review:['what should i review','review','what should i do next','what should i learn next','help me review']
};
const subjectAliases={'quantitative-chemistry':'what is concentration','math-concept':'what is observation','ethics-concept':'what is observation','inventory-concept':'what is observation','records-concept':'what is observation','instrument-concept':'what is equipment orientation','quality-concept':'what is observation','animal-concept':'what is observation','human-concept':'what is observation','micro-concept':'what is observation',environment:'what is observation',anatomy:'what is observation',ecology:'what is observation',genetics:'what is observation',division:'what is observation',histology:'what is magnification',cell:'what is magnification',electronics:'what is a circuit',cooling:'what is specific heat',induction:'what is observation',fluid:'what is volume',wave:'what is motion',energy:'what is motion',spring:'what is motion',pendulum:'what is motion',incline:'what is motion',optics:'what is observation',gravimetry:'what is observation',polarimetry:'what is calibration',chromatography:'what is observation',electrochemistry:'what is calibration',spectrophotometry:'what is calibration',refractometry:'what is calibration',density:'what is density',dilution:'what is dilution','advanced-titration':'what is repeatability',thermal:'what is specific heat',water:'what is volume',physics:'what is a circuit',plant:'what is magnification',engineering:'what is motion',irrigation:'what is flow','training-engineering':'what is dimensional measurement','training-medical':'what is equipment orientation','training-tvet':'what is orientation','introductory-titration':'what is observation'};
export function resolveTutorTopic(question,laboratory){
 if(typeof question!=='string'||question.length>160)return null;
 const query=question.trim().toLowerCase().replace(/[?!.]+$/,'').replace(/\s+/g,' ');
 if(query===subjectAliases[laboratory])return 'concept';
 return Object.keys(aliases).find(key=>aliases[key].includes(query))??null;
}
export function recommendLearning(lesson,{step=0,attempts=0,answered=false}={},allowed=true){
 if(!allowed||!lesson)return null;
 if(attempts>0&&!answered)return {kind:'review',step:1,text:'Revisit the concept: '+lesson.principle+' Then retry the knowledge check.'};
 if(answered){
  const pending=lesson.competencies?.find(c=>!c.complete);
  return pending?{kind:'practice',step:null,text:'Concept check completed. Continue the virtual practice and gather evidence for '+pending.label+'.'}:{kind:'reflect',step:null,text:'Concept check completed. Review your observation and explain the reasoning in your own words.'};
 }
 if(step===0)return {kind:'objective',step:0,text:'Begin with the learning objective: '+lesson.objective};
 if(step===1)return {kind:'concept',step:1,text:'Review the concept, then move to the knowledge check.'};
 return {kind:'check',step:2,text:'Try the knowledge check to evaluate conceptual understanding.'};
}
export function answerTutorQuestion({laboratory,question,lesson,progress,allowed=true}){
 if(!allowed||!lesson)return null;
 const topic=resolveTutorTopic(question,laboratory);
 if(topic==='objective')return lesson.objective;
 if(topic==='concept')return lesson.principle;
 if(topic==='evidence')return 'Recorded observations support comparison and interpretation. '+lesson.objective+' Use your own virtual observations as evidence.';
 if(topic==='progress')return (lesson.competencies?.length?lesson.completed+' of '+lesson.competencies.length+' practical competency indicators demonstrated. ':'Practical competency evidence is not available yet. ')+(progress?.answered?'Concept check completed.':'Concept check not yet completed.');
 if(topic==='review')return recommendLearning(lesson,progress,allowed).text;
 return 'This local tutor answers only the listed lesson topics. Choose an objective, concept, evidence, progress or review question.';
}
export function attachProfTutor({laboratory,isAllowed,host,onFollow}){
 const details=document.createElement('details');details.className='prof-tutor';details.hidden=true;
 const summary=document.createElement('summary');summary.textContent='Ask Prof. CEPRES and adaptive recommendations';
 const recommendation=document.createElement('p');recommendation.className='prof-recommendation';recommendation.setAttribute('aria-live','polite');
 const follow=document.createElement('button');follow.type='button';follow.textContent='Follow learning recommendation';
 const form=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),topics=document.createElement('datalist'),ask=document.createElement('button'),answer=document.createElement('p');
 input.type='text';input.maxLength=160;input.autocomplete='off';input.placeholder='Choose or type a supported question';input.setAttribute('list','prof-tutor-topics');topics.id='prof-tutor-topics';label.append('Your question (local lesson topics)',input);
 ask.type='submit';ask.textContent='Ask Prof. CEPRES';answer.className='prof-tutor-answer';answer.setAttribute('role','status');
 form.append(label,topics,ask);details.append(summary,recommendation,follow,form,answer);host.append(details);
 let context=null,current=null;
 const permitted=()=>!!context&&isAllowed()&&!details.hidden;
 form.onsubmit=e=>{e.preventDefault();if(!permitted())return;answer.textContent=answerTutorQuestion({...context,laboratory,question:input.value,allowed:true})??'';input.value=''};
 follow.onclick=()=>{if(permitted()&&Number.isInteger(current?.step))onFollow(current.step)};
 function update(lesson,progress){
  if(!lesson||!isAllowed()){
   context=current=null;details.hidden=true;details.open=false;input.value=answer.textContent=recommendation.textContent='';topics.replaceChildren();input.disabled=ask.disabled=follow.disabled=true;return;
  }
  const initializing=!context;context={lesson,progress};details.hidden=false;input.disabled=ask.disabled=false;
  if(initializing)topics.replaceChildren(...tutorTopics.map(([,text])=>{const option=document.createElement('option');option.value=text;return option}));
  current=recommendLearning(lesson,progress);if(recommendation.textContent!==current.text)recommendation.textContent=current.text;
  follow.disabled=!Number.isInteger(current.step);
 }
 return {update};
}
