import {newTitrationRoom,titrationRoomAction,advanceTitration,roomPH,roomEndpoint} from './titrationRoomState.js';
import {meniscusReading,titreFromReadings,summarizeTitres,titrationPracticalGrade} from './titrationPractical.js';

// Virtual introductory strong-acid/strong-base cases only; original lab remains unchanged.
export const TITRATION_CASES=Object.freeze({
 'titre-a':Object.freeze({label:'Virtual sample A',acidMolarity:.08,acidVolumeMl:25,baseMolarity:.1}),
 'titre-b':Object.freeze({label:'Virtual sample B',acidMolarity:.10,acidVolumeMl:25,baseMolarity:.1}),
 'titre-c':Object.freeze({label:'Virtual sample C',acidMolarity:.12,acidVolumeMl:25,baseMolarity:.1})
});
export const TITRATION_ASSIGNMENTS=Object.freeze(Object.entries(TITRATION_CASES).map(([id,c])=>Object.freeze({id,prompt:'Determine the concentration of '+c.label+' using '+c.acidVolumeMl+' mL virtual sample and '+c.baseMolarity.toFixed(3)+' mol/L reference. Record two concordant titres and a calculation.'})));
const fresh=(c,ppe=false)=>({...newTitrationRoom(),assignment:c,ppe});
export function newAdvancedTitration(id='titre-a'){
 if(!Object.hasOwn(TITRATION_CASES,id))throw Error('Unknown virtual titration case');
 const c=TITRATION_CASES[id];return {caseId:id,sampleLabel:c.label,acidVolumeMl:c.acidVolumeMl,baseMolarity:c.baseMolarity,trial:fresh(c),records:[],observed:null,points:[],reportedM:null,notes:'',events:[]};
}
const round=(n,d=2)=>Number(n.toFixed(d)),near=(a,b,t)=>Math.abs(a-b)<=t+1e-8;
export function advancedTitrationAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid titration action');
 const t=s.trial,log=message=>{s.events.push({id,message});if(s.events.length>150)s.events.shift();return message};
 if(id==='next'){
  if(!t.records.length||s.records.length>=5)return log('Record the current trial first; maximum five trials.');
  s.trial=fresh(TITRATION_CASES[s.caseId],t.ppe);s.observed=null;s.points=[];s.reportedM=null;s.notes='';return log('New virtual trial started.');
 }
 if(id.startsWith('calculate:')){
  const summary=summarizeTitres(s.records),value=Number(id.slice(10));
  if(!summary.concordant||!Number.isFinite(value)||value<=0||value>1)return log('Two concordant trials and a valid concentration are required.');
  s.reportedM=value;return log('Calculation saved.');
 }
 if(id.startsWith('notes:')){s.notes=id.slice(6).trim();return log('Interpretation saved.')}
 if(t.records.length)return log('Start the next trial before changing apparatus.');
 if(id.startsWith('deliver:')){
  const amount=Number(id.slice(8));if(![5,1,.5,.1].includes(amount)||t.delivered+amount>50+1e-8||titrationRoomAction(t,'valve')!=='flow')return log('Virtual delivery unavailable.');
  advanceTitration(t,.1,amount/.1);if(t.events.length>150)t.events.splice(0,t.events.length-150);t.delivered=round(t.delivered);s.observed=null;s.points.push({volumeMl:t.delivered,pH:round(roomPH(t),3)});return log('Reference delivered.');
 }
 if(id.startsWith('observe:')){
  const m=/^observe:(\d{1,2}(?:\.\d)?):(\d{1,2}(?:\.\d)?):(true|false)$/.exec(id);
  if(!m||m[3]!=='true'||!t.inspected||!t.delivered)return log('Observe both burette readings at eye level.');
  const initialMl=Number(m[1]),finalMl=Number(m[2]);if(initialMl<0||finalMl<initialMl||finalMl>50)return log('Invalid burette readings.');
  titreFromReadings(initialMl,finalMl);s.observed={initialMl,finalMl};titrationRoomAction(t,'read:'+finalMl);return log('Observation saved.');
 }
 if(id==='record'){
  if(!s.observed||!t.delivered||!t.inspected)return log('Record both readings before saving a trial.');
  titrationRoomAction(t,'notebook');
  if(!t.records.length)return log('Trial is incomplete.');
  const {initialMl,finalMl}=s.observed,accepted=near(initialMl,0,.1)&&near(finalMl,meniscusReading(t.delivered),.11)&&near(t.delivered,roomEndpoint(t),.25);
  s.records.push({initialMl,finalMl,titre:titreFromReadings(initialMl,finalMl),accepted,prepared:t.flask==='bench'&&t.burette==='bench'&&!!t.sampleMl&&t.filled,calibrated:t.inspected,indicator:t.indicatorAdded,pH:round(roomPH(t),3),points:structuredClone(s.points)});
  return log(accepted?'Trial recorded within teaching tolerance.':'Trial recorded; repeat observation.');
 }
 if(!['safety','flask','burette','bench','sample','reference','indicator','store','inspect'].includes(id))throw Error('Unsupported advanced titration action');
 const before=t.sampleMl,result=titrationRoomAction(t,id);if(!before&&t.sampleMl)s.points=[{volumeMl:0,pH:round(roomPH(t),3)}];if(t.events.length>150)t.events.splice(0,t.events.length-150);return log(result);
}
export function advancedTitrationAnalysis(s){
 const summary=summarizeTitres(s.records);if(!summary.concordant)return {summary,concentration:null,standardUncertainty:null};
 const concentration=s.baseMolarity*summary.mean/s.acidVolumeMl,meanU=Math.hypot(.05,.05)/Math.sqrt(summary.count);
 return {summary,concentration,standardUncertainty:concentration*Math.hypot(meanU/summary.mean,.1/s.acidVolumeMl)};
}
export function advancedTitrationAssessment(s){
 const analysis=advancedTitrationAnalysis(s),calc=analysis.concentration!==null&&s.reportedM!==null&&near(s.reportedM,analysis.concentration,Math.max(.0005,analysis.concentration*.005));
 const t=s.trial,r=s.records;
 const grade=titrationPracticalGrade({ppe:t.ppe,prepared:r.some(x=>x.prepared)||t.flask==='bench'&&t.burette==='bench'&&!!t.sampleMl&&t.filled,calibrated:r.some(x=>x.calibrated)||t.inspected,indicator:r.some(x=>x.indicator)||t.indicatorAdded,trials:r,notes:calc?s.notes:''});
 return {...grade,passed:grade.passed&&calc,calculationCorrect:calc};
}
export function advancedTitrationGuide(s){
 const t=s.trial;if(!t.ppe)return 'Prepare virtual safety equipment.';
 if(t.records?.length||t.recorded)return s.records.length<2?'Start a fresh trial and repeat the measurement.':'Review your concordant measurements or repeat, then calculate and interpret the concentration.';
 if(t.held)return t.held==='flask'||t.held==='burette'?'Place the apparatus on the bench.':'Use the held item at its matching apparatus, then return it to storage.';
 if(t.flask!=='bench'||t.burette!=='bench')return 'Collect and place the flask and burette.';
 if(!t.sampleMl||!t.filled||!t.indicatorAdded)return 'Prepare the virtual sample, reference solution and indicator.';
 if(!t.inspected)return 'Inspect the burette scale.';
 if(!s.observed)return 'Use incremental delivery and observe the indicator and burette scale.';
 return 'Save the trial observation.';
}
export function advancedTitrationStudentState(s,reveal=false){
 const {assignment,events,records,...trial}=s.trial;
 return {sampleLabel:s.sampleLabel,acidVolumeMl:s.acidVolumeMl,baseMolarity:s.baseMolarity,trial:{...trial,recorded:records.length>0,pH:roomPH(s.trial)},records:s.records.map(({initialMl,finalMl,titre,points,accepted})=>({initialMl,finalMl,titre,points,...(reveal?{accepted}:{})})),observed:s.observed,points:s.points,reportedM:s.reportedM,notes:s.notes};
}
