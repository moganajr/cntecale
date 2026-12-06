import {attachProfTutor} from './profCepresTutor.js';
/** Concept-only formative teaching. No assessment submissions or network calls. */
const questions={
 'quantitative-chemistry':{prompt:'What does concentration describe?',options:['The colour of a vessel','Amount of solute in a defined volume','The size of a laboratory'],correct:1,hint:'Think about the amount of material in relation to volume.'},
 'math-concept':{prompt:'What does a zero range mean for these fictional values?',options:['All values are equal','The mean is always zero','All values are missing'],correct:0,hint:'The range is maximum minus minimum.'},
 'ethics-concept':{prompt:'Which response supports professional ethics?',options:['Preserve honest observations and request instructor review','Invent observations','Mock peers'],correct:0,hint:'Honesty and respect support responsible learning.'},
 'inventory-concept':{prompt:'What should happen when fictional stock counts differ?',options:['Preserve both counts and flag the difference','Invent a count','Ignore the difference'],correct:0,hint:'Reconciliation requires accurate records.'},
 'records-concept':{prompt:'What should a learner do about a missing fictional field?',options:['Preserve the record and flag the omission','Invent an entry','Delete every record'],correct:0,hint:'Accuracy and traceability matter.'},
 'instrument-concept':{prompt:'What is the purpose of an inert equipment illustration?',options:['Recognize general exterior features and documentation','Operate a real clinical instrument','Determine a diagnosis'],correct:0,hint:'These are nonfunctional generic symbols.'},
 'quality-concept':{prompt:'What does the shaded band represent here?',options:['An invented classroom reference band','A universal clinical acceptance limit','A patient diagnosis'],correct:0,hint:'All values are fictional arbitrary points.'},
 'animal-concept':{prompt:'Do all animals in a broad group share identical adaptations?',options:['No, individual species vary','Yes, every species shares identical abilities','Yes, illustrations prove individual traits'],correct:0,hint:'Illustrations are simplified examples.'},
 'human-concept':{prompt:'What does a conceptual organ icon represent?',options:['A simplified organ-system concept','A clinical measurement','An individual diagnosis'],correct:0,hint:'The icons represent broad concepts only.'},
 'micro-concept':{prompt:'Can an abstract shape identify a real organism?',options:['No, it only illustrates a broad descriptor','Yes, it proves species identity','Yes, it proves health status'],correct:0,hint:'The icons are fictional and nonclinical.'},
 environment:{prompt:'Can one fictional indicator establish real ecosystem quality?',options:['No, multiple validated observations are needed','Yes, it establishes all conditions','Yes, it identifies real species'],correct:0,hint:'The numbers are invented and represent one limited indicator.'},
 anatomy:{prompt:'What is the purpose of these numbered illustrations?',options:['To connect plant structures with general functions','To measure actual plant physiology','To diagnose plant disease'],correct:0,hint:'These are stylized diagrams for conceptual identification.'},
 ecology:{prompt:'What does the stable portion of the fictional graph illustrate?',options:['A conceptual population plateau','A universal real population size','A diagnosis'],correct:0,hint:'Observe the repeated final counts.'},
 genetics:{prompt:'What does a fictional Punnett square illustrate?',options:['The distribution of symbolic outcomes','A diagnosis','A guaranteed outcome'],correct:0,hint:'Count equally likely token combinations.'},
 division:{prompt:'What does the fictional icon percentage describe?',options:['The fraction of marked icons in this grid','A measured real cell growth rate','A real diagnosis'],correct:0,hint:'The count dataset is invented for arithmetic practice.'},
 histology:{prompt:'What is compared in these synthetic tissue illustrations?',options:['The arrangement of illustrated cells','A patient’s diagnosis','A live culture’s behavior'],correct:0,hint:'These are nonclinical structural diagrams.'},
 cell:{prompt:'What is the purpose of the scale on a synthetic cell diagram?',options:['Estimate illustrated width','Determine the organism’s health','Change the cell structure'],correct:0,hint:'Multiply the number of divisions by the stated unit.'},
 electronics:{prompt:'What does the ideal charging time constant describe?',options:['How quickly the curve approaches its final voltage','The mass of the module','The number of observations'],correct:0,hint:'Compare time with the charging voltage.'},
 cooling:{prompt:'What does a smaller cooling rate imply for the fictional insulated vessel?',options:['It approaches room temperature more slowly','It never cools','Its mass increases'],correct:0,hint:'Compare both temperature-time curves.'},
 induction:{prompt:'What happens to the signed voltage when the virtual flux change reverses?',options:['Its sign reverses','It stays identical','It becomes mass'],correct:0,hint:'Compare the direction of flux change.'},
 fluid:{prompt:'What determines buoyant force in the ideal open tank?',options:['The weight of displaced liquid','The color of the tank','The depth alone'],correct:0,hint:'Compare displaced volume and liquid density.'},
 wave:{prompt:'How far apart are adjacent nodes in an ideal standing wave?',options:['Half a wavelength','One full wavelength','Two wavelengths'],correct:0,hint:'Use twice the node spacing for wavelength.'},
 energy:{prompt:'Where does the missing mechanical energy go in the dissipative model?',options:['Into thermal energy','It disappears from total energy','Into mass alone'],correct:0,hint:'Total energy includes dissipated thermal energy.'},
 spring:{prompt:'What does the slope of a force-extension graph represent?',options:['Spring constant','Elapsed time','Mass alone'],correct:0,hint:'Compare change in force with change in extension.'},
 pendulum:{prompt:'Why plot period squared against length?',options:['The ideal relationship is linear','It removes the need for measurements','The period is independent of length'],correct:0,hint:'The slope of the line relates to gravity.'},
 incline:{prompt:'What does the slope of a velocity-time graph represent?',options:['Acceleration','Distance alone','Mass'],correct:0,hint:'Acceleration is the change in velocity per unit time.'},
 optics:{prompt:'What indicates a sharp virtual image?',options:['The two displayed rays converge at the screen','The screen is farthest from the object','The object distance is zero'],correct:0,hint:'Compare the two ray endpoints.'},
 gravimetry:{prompt:'Why record empty dish mass?',options:['To determine the net sample mass','To increase the mass loss','To replace the final reading'],correct:0,hint:'Subtract the empty dish reading from the gross reading.'},
 polarimetry:{prompt:'Why observe the blank angle?',options:['To account for the baseline offset','To change the sample','To remove the need for a reference'],correct:0,hint:'The blank establishes the baseline of this synthetic scale.'},
 chromatography:{prompt:'How is Rf calculated in this synthetic chromatogram?',options:['Band distance divided by front distance','Front distance divided by band distance','Sum of both distances'],correct:0,hint:'Use the same baseline for both distances.'},
 electrochemistry:{prompt:'Can these two synthetic meter readings establish drinking-water safety?',options:['No, they illustrate only two properties','Yes, all other tests are unnecessary','Yes, if the measurements agree'],correct:0,hint:'Water safety cannot be determined from these two simulated properties.'},
 spectrophotometry:{prompt:'Why measure multiple standards?',options:['To estimate the calibration relationship','To remove the need for a blank','To change the unknown concentration'],correct:0,hint:'Multiple known concentrations define a calibration relationship.'},
 refractometry:{prompt:'Why repeat a virtual optical measurement?',options:['To estimate repeatability','To change the reference concentration','To avoid recording observations'],correct:0,hint:'Repeated readings reveal variation in the measurement.'},
 density:{prompt:'Which two measured quantities define density?',options:['Mass and volume','Time and colour','Temperature and time'],correct:0,hint:'Density compares the mass of a sample with the space it occupies.'},
 dilution:{prompt:'In the ideal dilution model, what is conserved?',options:['The original volume','The original concentration','The amount of dissolved material'],correct:2,hint:'The volume and concentration can change while the dissolved material remains.'},
 'advanced-titration':{prompt:'Why compare repeated virtual observations?',options:['To change the assignment','To evaluate repeatability','To avoid recording evidence'],correct:1,hint:'Repeatability describes the agreement among observations.'},
 thermal:{prompt:'Which observation is related to energy transfer in the ideal water model?',options:['The container colour','The notebook title','Temperature change'],correct:2,hint:'Consider how the sample temperature responds to transferred energy.'},
 water:{prompt:'What does a graduated scale represent?',options:['Defined measurement intervals','The age of the apparatus','The colour of a sample'],correct:0,hint:'Each graduation corresponds to a measurement interval.'},
 'introductory-titration':{prompt:'Which statement describes reliable interpretation?',options:['A visual change replaces all records','A visual observation and recorded evidence serve different purposes','The vessel colour establishes the result'],correct:1,hint:'An observation is useful when distinguished from quantitative evidence.'},
 physics:{prompt:'What does an ideal circuit model help compare?',options:['The age of equipment','The room layout','Relationships among electrical quantities'],correct:2,hint:'Think about voltage, current and resistance as modeled quantities.'},
 plant:{prompt:'What should a plant-slide observation distinguish?',options:['Visible features from interpretation','The names of classroom seats','The colour of a notebook'],correct:0,hint:'Describe what is visible before drawing conclusions.'},
 engineering:{prompt:'What do virtual mechanical models help us relate?',options:['The learner name and date','Motion, geometry and measured changes','The lab wall colour'],correct:1,hint:'Mechanical relationships can be interpreted through recorded motion observations.'},
 irrigation:{prompt:'What two quantities describe a flow measurement?',options:['Colour and shape','Mass and colour','Volume and time'],correct:2,hint:'Flow relates the volume observed to a duration.'},
 'training-engineering':{prompt:'What makes a dimensional observation interpretable?',options:['Consistent units and a reference scale','A larger notebook','A different room colour'],correct:0,hint:'A dimension is a comparison with a reference scale.'},
 'training-medical':{prompt:'What is the purpose of the inert equipment orientation?',options:['To operate a clinical device','To identify visible exterior features','To provide patient care'],correct:1,hint:'Orientation here concerns exterior recognition, not clinical operation.'},
 'training-tvet':{prompt:'Which properties describe a component in the virtual fixture?',options:['Colour and room name','Time and learner name','Position and orientation'],correct:2,hint:'Where an object is and how it is oriented are independent spatial properties.'}
};
export function learningQuestion(laboratory,allowed=true){
 if(!allowed||!Object.hasOwn(questions,laboratory))return null;
 const q=questions[laboratory];return {...q,options:[...q.options]};
}
export function checkKnowledge(laboratory,choice,allowed=true){
 const q=learningQuestion(laboratory,allowed);
 if(!q||!Number.isInteger(choice)||choice<0||choice>=q.options.length)return null;
 return choice===q.correct?{correct:true,feedback:'Correct. You have demonstrated this concept in the practice check.'}:{correct:false,feedback:'Not yet. '+q.hint+' Review the concept and try again.'};
}
export function createLocalNarrator(engine=globalThis.speechSynthesis,make=typeof globalThis.SpeechSynthesisUtterance==='function'?text=>new globalThis.SpeechSynthesisUtterance(text):null){
 let active=null;
 function stop(){if(active){active=null;try{engine.cancel()}catch{}}}
 function speak(text,onError=()=>{},onEnd=()=>{}){
  stop();if(!engine||!make||typeof text!=='string'||!text.trim())return false;
  try{
   const voice=engine.getVoices().find(v=>v.localService===true&&/^en(?:-|$)/i.test(v.lang));
   if(!voice)return false;
   const utterance=make(text);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=.95;
   utterance.onend=()=>{if(active===utterance){active=null;onEnd()}};
   utterance.onerror=()=>{if(active===utterance){active=null;onError()}};
   active=utterance;engine.speak(utterance);return true;
  }catch{active=null;return false}
 }
 return {speak,stop};
}
export function attachInstructorLearning({laboratory,isAllowed,host,narrator=createLocalNarrator()}){
 const details=document.createElement('details');details.className='prof-learning';details.hidden=true;
 const summary=document.createElement('summary');summary.textContent='Sequenced lesson and knowledge check';
 const stepLabel=document.createElement('h4'),content=document.createElement('p'),choices=document.createElement('div'),feedback=document.createElement('p'),voiceStatus=document.createElement('p');
 choices.className='prof-knowledge-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label','Knowledge check choices');feedback.className='prof-knowledge-feedback';feedback.setAttribute('role','status');voiceStatus.className='prof-voice-status';voiceStatus.setAttribute('role','status');
 const controls=document.createElement('div');controls.className='prof-learning-controls';
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
 let lesson=null,step=0,attempts=0,answered=false,result=null;
 const progress=()=>({step,attempts,answered});
 const permitted=()=>!!lesson&&isAllowed()&&!details.hidden;
 const back=button('Previous lesson step',()=>{if(permitted()&&step>0){step--;paint()}});
 const next=button('Next lesson step',()=>{if(permitted()&&step<2){step++;paint()}});
 const review=button('Review concept',()=>{if(permitted()){step=1;paint()}});
 const narrate=button('Read this lesson aloud',()=>{if(!permitted())return;voiceStatus.textContent=narrator.speak(stepLabel.textContent+'. '+content.textContent+(step===2?' '+learningQuestion(laboratory).options.join('. '):''),()=>{if(permitted())voiceStatus.textContent='Narration unavailable. The lesson text remains available.'})?'Reading with a local voice.':'No local English voice available. The lesson text remains available.'});
 const stop=button('Stop narration',()=>{if(!permitted())return;narrator.stop();voiceStatus.textContent='Narration stopped.'});
 controls.append(back,next,narrate,stop);
 details.append(summary,stepLabel,content,controls,choices,feedback,review,voiceStatus);host.append(details);
 const tutor=attachProfTutor({laboratory,isAllowed,host:details,onFollow:nextStep=>{if(permitted()){step=nextStep;paint()}}});
 function paint(){
  narrator.stop();voiceStatus.textContent='';choices.replaceChildren();feedback.textContent='';tutor.update(lesson,progress());
  const q=learningQuestion(laboratory,permitted());
  if(!q){stepLabel.textContent=content.textContent='';review.hidden=true;back.disabled=next.disabled=narrate.disabled=stop.disabled=true;return;}
  const titles=['Learning objective','Concept explanation','Knowledge check'];
  stepLabel.textContent='Step '+(step+1)+' of 3: '+titles[step];
  content.textContent=[lesson.objective,lesson.principle,q.prompt][step];
  back.disabled=step===0;next.disabled=step===2;narrate.disabled=stop.disabled=false;review.hidden=step!==2||!result||result.correct;
  if(step===2){
   if(result)feedback.textContent=result.feedback;
   for(const [i,option] of q.options.entries()){
    const choice=button(option,()=>{if(!permitted()||answered)return;attempts++;result=checkKnowledge(laboratory,i);answered=result.correct;tutor.update(lesson,progress());feedback.textContent=result.feedback;review.hidden=result.correct;if(answered)for(const b of choices.querySelectorAll('button'))b.disabled=true});
    choice.disabled=answered;choices.append(choice);
   }
  }
 }
 details.addEventListener('toggle',()=>{if(!details.open){narrator.stop();voiceStatus.textContent=''}});
 window.addEventListener('pagehide',()=>narrator.stop());
 document.addEventListener('visibilitychange',()=>{if(document.hidden){narrator.stop();voiceStatus.textContent=''}});
 function update(nextLesson){
  if(!nextLesson||!isAllowed()){
   lesson=null;step=0;attempts=0;answered=false;result=null;details.hidden=true;details.open=false;paint();return;
  }
  const initializing=!lesson;lesson=nextLesson;details.hidden=false;
  if(initializing)paint();else tutor.update(lesson,progress());
 }
 return {update};
}
