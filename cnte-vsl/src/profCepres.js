// Static, simulation-only teaching cards. The instructor never submits actions.
const lessons={
 'quantitative-chemistry':{title:'Concentration and precision',objective:'Relate measured solute mass and final solution volume to concentration.',principle:'Concentration expresses the amount of solute in a defined volume. Calibration, measurement uncertainty and uniform mixing influence the reliability of a recorded result.',demo:'Observe the virtual flask at eye level.'},
 density:{title:'Density and measurement',objective:'Relate measured mass and volume to the density of a virtual sample.',principle:'Density is a ratio of mass to volume. Comparing observations requires consistent units and attention to uncertainty in both quantities.',demo:'Observe the virtual cylinder at eye level.'},
 dilution:{title:'Conservation in dilution',objective:'Explain the relationship between concentration and volume in a virtual dilution.',principle:'A dilution model conserves the amount of dissolved material while the solution volume changes. Precise observations are important when evaluating the model.',demo:'Observe the virtual flask at eye level.'},
 'advanced-titration':{title:'Repeatability and evidence',objective:'Interpret repeated virtual trial observations and explain repeatability.',principle:'Repeated observations help distinguish random variation from a consistent result. A graph can support interpretation, but measurement quality determines confidence.',demo:'Observe the virtual instrument at eye level.'},
 thermal:{title:'Energy and temperature',objective:'Interpret virtual energy and temperature observations in an ideal water model.',principle:'Specific heat relates energy change, sample mass and temperature change. Idealized models have assumptions that must be considered when interpreting observations.',demo:'Observe the virtual thermometer close-up.'}
};
const labels={safety:'Safety',calibration:'Calibration',tare:'Balance preparation',procedure:'Procedure',record:'Recorded evidence',accuracy:'Accuracy',collection:'Sample collection',mass:'Mass observation',volume:'Volume observation',calculation:'Calculation',planning:'Planning',equipment:'Equipment preparation',transfer:'Transfer',mixing:'Mixing',preparation:'Preparation',indicator:'Indicator observation',technique:'Technique',repeatability:'Repeatability',measurements:'Measurements',analysis:'Analysis',apparatus:'Apparatus preparation',measurement:'Measurement',initial:'Initial observation',energy:'Energy observations',final:'Final observation'};
export function instructorLesson(laboratory,assessment,allowed){
 if(!allowed||!Object.hasOwn(lessons,laboratory))return null;
 const values=assessment?.checks??assessment?.components??{};
 const competencies=Object.entries(values).filter(([key])=>Object.hasOwn(labels,key)).map(([key,value])=>({label:labels[key],complete:value===true||(typeof value==='number'&&value>0)}));
 return {...lessons[laboratory],competencies,completed:competencies.filter(c=>c.complete).length};
}
export function attachProfCepres({laboratory,guide,isAllowed}){
 const panel=document.createElement('section');panel.id='profCepres';panel.className='prof-cepres';panel.hidden=true;panel.setAttribute('aria-label','Prof. CEPRES virtual instructor');
 const heading=document.createElement('h2');heading.textContent='Prof. CEPRES | Virtual instructor';
 const title=document.createElement('h3'),objective=document.createElement('p'),principle=document.createElement('p'),progress=document.createElement('p'),list=document.createElement('ul'),demoText=document.createElement('p'),status=document.createElement('p');
 status.setAttribute('role','status');progress.setAttribute('aria-live','polite');
 const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Why this matters';details.append(summary,principle);
 const indicators=document.createElement('details'),indicatorSummary=document.createElement('summary');indicatorSummary.textContent='Competency details';indicators.append(indicatorSummary,list);
 const button=document.createElement('button');button.type='button';button.textContent='Show virtual instrument close-up';
 button.onclick=()=>{if(!isAllowed()||panel.hidden)return;const view=document.querySelector('[data-camera-view="eye-level"]');if(!view){status.textContent='The 3D view is unavailable; use the accessible practical controls.';return;}view.click();document.querySelector('#scene')?.scrollIntoView({block:'center'});status.textContent='View changed only; no practical action was submitted.'};
 panel.append(heading,title,objective,details,progress,indicators,demoText,button,status);guide.after(panel);
 let signature='';
 function update(assessment){
  const lesson=instructorLesson(laboratory,assessment,isAllowed()),next=JSON.stringify(lesson);
  if(next===signature)return;signature=next;panel.hidden=!lesson;button.disabled=!lesson;
  if(!lesson){title.textContent=objective.textContent=principle.textContent=progress.textContent=demoText.textContent=status.textContent='';list.replaceChildren();details.open=indicators.open=false;indicators.hidden=true;return;}
  title.textContent=lesson.title;objective.textContent=lesson.objective;principle.textContent=lesson.principle;demoText.textContent=lesson.demo;
  progress.textContent=lesson.competencies.length?lesson.completed+' of '+lesson.competencies.length+' competency indicators demonstrated in this practice.':'Competency review will appear when assessment evidence is available.';
  indicators.hidden=!lesson.competencies.length;list.replaceChildren(...lesson.competencies.map(c=>{const li=document.createElement('li');li.textContent=(c.complete?'Demonstrated: ':'Not yet demonstrated: ')+c.label;return li}));
 }
 update(null);return {update};
}
