import {createLocalNarrator} from './profCepresLearning.js';

// Explicit opt-in, local synthesis, and the very same guidance gate as the text.
export function createVoiceInstructions({narrator=createLocalNarrator(),isAllowed,report=()=>{}}){
 let automatic=false,last='',current='',intro='';
 function speak(text){
  if(!isAllowed()||!text)return false;
  const ok=narrator.speak(text,()=>report('Voice unavailable. Read the visible instructions instead.'),()=>report('Voice instruction finished.'));
  report(ok?'Prof. CEPRES is speaking.':'No local English voice available. Read the visible instructions instead.');return ok;
 }
 function stop(){automatic=false;narrator.stop();report('Voice instructions stopped.');}
 function update(lesson,guide){
  if(!lesson||!isAllowed()){automatic=false;last=current=intro='';narrator.stop();report('');return;}
  intro=lesson.title+'. '+lesson.objective+' '+lesson.principle;
  current=typeof guide==='string'?guide.trim():'';
  if(current!==last){last=current;if(automatic&&current)speak(current);}
 }
 function setAutomatic(enabled){
  automatic=!!enabled&&isAllowed();if(automatic)speak(current||intro);else stop();return automatic;
 }
 return {update,setAutomatic,stop,readIntroduction:()=>speak(intro),readInstruction:()=>speak(current),get automatic(){return automatic}};
}

export function attachVoiceInstructions({host,isAllowed,narrator}){
 const section=document.createElement('section');section.className='prof-voice';section.setAttribute('aria-label','Voice instructions');
 const title=document.createElement('h3');title.textContent='Voice instructions';
 const label=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.id='profVoiceAutomatic';label.append(toggle,document.createTextNode(' Speak new guidance automatically'));
 const controls=document.createElement('div');controls.className='prof-learning-controls';
 const status=document.createElement('p');status.className='prof-instruction-voice-status';status.setAttribute('role','status');
 const voice=createVoiceInstructions({narrator,isAllowed,report:text=>{status.textContent=text;}});
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
 const intro=button('Listen to introduction',()=>voice.readIntroduction()),step=button('Repeat current instruction',()=>voice.readInstruction()),stop=button('Stop voice instructions',()=>{voice.stop();toggle.checked=false;});
 toggle.onchange=()=>{toggle.checked=voice.setAutomatic(toggle.checked);};controls.append(intro,step,stop);section.append(title,label,controls,status);host.append(section);
 function update(lesson,guide){voice.update(lesson,guide);toggle.checked=voice.automatic;toggle.disabled=intro.disabled=stop.disabled=!lesson;step.disabled=!lesson||!guide?.trim();}
 function silence(){voice.stop();toggle.checked=false;}
 window.addEventListener('pagehide',silence);document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
 return {update};
}
