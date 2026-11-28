/** Clean-water bench model. Illustrative rates, not field irrigation specifications. */
export const IRR_PARTS=['line','valve','cup','insert'];
export const IRR_OBJECTS=[...IRR_PARTS,'spare'];
export const IRR_LABELS={line:'Water line',valve:'Flow control valve',cup:'Graduated collector',insert:'Original insert',spare:'Replacement insert'};
export const IRR_HOME={line:[-5,-2.4],valve:[-4,-2.4],cup:[-3,-2.4],insert:[-5,-2.4],spare:[-3,-2.4]};
export const IRR_STATIONS={safety:[4,-2.4],bench:[0,.55],store:[-4,-2.4],low:[0,.55],high:[0,.55],start:[0,.55],stop:[0,.55],record:[1.5,.55],drain:[1.5,.55],fault:[0,.55],inspect:[0,.55],diagnose:[0,.55],diagnoseValve:[0,.55]};
export const newIrrigationRoom=()=>({items:Object.fromEntries(IRR_OBJECTS.map(id=>[id,'store'])),held:null,safe:false,faultMode:false,inspected:false,diagnosed:false,level:'low',flow:null,flowAt:null,elapsed:0,volume:0,trial:null,records:[],events:[],notes:'',spatialPose:null});
export const irrigationReady=s=>s.held===null&&['line','valve','cup'].every(p=>s.items[p]==='bench')&&(s.items.insert==='bench'||s.faultMode&&s.items.spare==='bench');
export const irrigationRate=s=>(s.level==='high'?20:10)*(s.faultMode&&s.items.insert==='bench'?.5:1);
export function advanceIrrigation(s,dt){
 if(s.flow!=='irrigate'||!Number.isFinite(dt)||dt<=0)return !!s.flow;
 const step=Math.min(dt,1,Math.max(0,5-s.elapsed));s.elapsed=Math.min(5,s.elapsed+step);if(s.elapsed>=5-1e-8)s.elapsed=5;s.volume=s.elapsed*irrigationRate(s);
 return s.elapsed<5;
}
export function irrigationAction(s,id){
 const log=result=>{s.events.push({action:id,result});if(s.events.length>150)s.events.shift();return result};
 if(id==='stop'){s.flow=null;s.flowAt=null;return log('Water flow stopped.')}
 if(s.flow)throw Error('Stop the flow before changing the model.');
 if(id==='fault'){if(s.events.length)throw Error('Restart before selecting the fault challenge.');s.faultMode=true;return log('Fault challenge selected: measure the clean-water output and inspect the insert.')}
 if(id==='safety'){s.safe=true;return log('Checked the clean-water model and collection tray.')}
 if(!s.safe)throw Error('Check the safety station first.');
 if(IRR_OBJECTS.includes(id)){
  if(id==='spare'&&!s.faultMode)throw Error('The replacement is available only in the fault challenge.');
  if(s.held)throw Error('Place the component already in your hand first.');
  if(s.faultMode&&id==='insert'&&s.items.insert==='bench'&&!s.diagnosed)throw Error('Inspect and diagnose the restriction before removing the insert.');
  if(!['store','bench'].includes(s.items[id]))throw Error('Component unavailable.');
  s.items[id]='held';s.held=id;return log('Collected '+IRR_LABELS[id]+'.');
 }
 if(id==='bench'||id==='store'){
  const p=s.held;if(!p)throw Error('Collect a component first.');
  if(id==='bench'&&p==='spare'&&(!s.diagnosed||s.items.insert!=='store'))throw Error('Diagnose and return the original insert first.');
  if(id==='bench'&&p==='insert'&&s.items.spare==='bench')throw Error('The insert position is occupied.');
  s.items[p]=id;s.held=null;return log(id==='bench'?'Placed '+IRR_LABELS[p]+' on the bench.':'Returned '+IRR_LABELS[p]+' to storage.');
 }
 if(id==='low'||id==='high'){if(s.items.valve!=='bench')throw Error('Install the flow control valve first.');s.level=id;return log('Selected '+id+' flow setting.');}
 if(id==='drain'){s.elapsed=0;s.volume=0;s.trial=null;return log('Collector emptied for the next clean-water trial.');}
 if(id==='start'){if(!irrigationReady(s))throw Error('Collect and assemble all four model components.');if(s.trial)throw Error('Empty the collector before starting a new trial.');s.trial={level:s.level,phase:s.faultMode?(s.items.spare==='bench'?'after':'before'):'normal',recorded:false};s.flow='irrigate';s.flowAt=Date.now();return log('Water is flowing. Compare the collected volume over the five-second trial.');}
 if(id==='record'){
  if(!s.trial||s.elapsed<5)throw Error('Complete the five-second trial before recording.');
  if(s.trial.recorded)throw Error('This trial has already been recorded.');
  if(s.records.length>=100)throw Error('Observation limit reached.');
  const volume=Math.round(s.volume*100)/100,seconds=Math.round(s.elapsed*100)/100;
  s.records.push({level:s.trial.level,phase:s.trial.phase,volume,seconds,rate:Math.round(volume/seconds*100)/100});s.trial.recorded=true;return log('Measured water volume and elapsed time recorded.');
 }
 if(id==='inspect'){if(!s.faultMode||s.items.insert!=='bench'||!s.records.some(r=>r.phase==='before'))throw Error('Assemble the fault model and record a baseline before inspecting.');s.inspected=true;return log('The original insert visibly contains a restriction.');}
 if(id==='diagnoseValve'){if(!s.inspected)throw Error('Inspect the model first.');return log('The valve setting is correct; re-examine the original insert.');}
 if(id==='diagnose'){if(!s.inspected)throw Error('Inspect the original insert first.');s.diagnosed=true;return log('Restriction diagnosed. Return the original insert and seat the replacement.');}
 throw Error('Unknown irrigation action');
}
export function irrigationReport(s){
 const normal=s.records.filter(r=>r.phase==='normal'),before=s.records.filter(r=>r.phase==='before'),after=s.records.filter(r=>r.phase==='after');
 const comparison=normal.some(r=>r.level==='low')&&normal.some(r=>r.level==='high');
 const repaired=s.items.insert==='store'&&s.items.spare==='bench'&&irrigationReady(s);
 const retest=before.some(b=>after.some(a=>b.level===a.level&&a.rate>b.rate));
 const rubric=s.faultMode?{safety:s.safe?10:0,baseline:before.length?15:0,inspection:s.inspected?15:0,diagnosis:s.diagnosed?15:0,replacement:repaired?20:0,retest:retest?15:0,interpretation:s.notes.trim().length>=30?10:0}:{safety:s.safe?15:0,assembly:irrigationReady(s)?25:0,low:normal.some(r=>r.level==='low')?20:0,high:normal.some(r=>r.level==='high')?20:0,interpretation:s.notes.trim().length>=30?20:0};
 const score=Object.values(rubric).reduce((a,b)=>a+b,0);return {score,passed:score===100&&!s.flow&&(s.faultMode?retest:comparison),rubric};
}
