/** Attempt-weighted aggregate analytics of authorized lecturer room snapshots. */
export const DISCIPLINES=Object.freeze({'quantitative-chemistry':'Chemistry',density:'Chemistry',dilution:'Chemistry','advanced-titration':'Chemistry',thermal:'Chemistry',electronics:'Physics',cooling:'Physics',induction:'Physics',fluid:'Physics',wave:'Physics',energy:'Physics',spring:'Physics',pendulum:'Physics',incline:'Physics',optics:'Physics',gravimetry:'Chemistry',polarimetry:'Chemistry',chromatography:'Chemistry',electrochemistry:'Chemistry',spectrophotometry:'Chemistry',refractometry:'Chemistry',chemistry:'Chemistry',water:'Foundations',physics:'Physics','animal-concept':'Biology','human-concept':'Biology','micro-concept':'Biology',environment:'Biology',anatomy:'Biology',ecology:'Biology',genetics:'Biology',division:'Biology',histology:'Biology',cell:'Biology',plant:'Biology',engineering:'Engineering',irrigation:'Agriculture','training-engineering':'Engineering','training-medical':'Nonclinical equipment orientation','math-concept':'Medical Laboratory','ethics-concept':'Medical Laboratory','inventory-concept':'Medical Laboratory','records-concept':'Medical Laboratory','instrument-concept':'Medical Laboratory','quality-concept':'Medical Laboratory','training-tvet':'TVET'});
const number=n=>Number.isFinite(n)&&n>=0&&n<=100;
const counters=()=>({approved:0,modelScore:0,modelPassed:0,facultyScored:0,facultyScore:0,thresholdAssessed:0,thresholdMet:0});
function add(target,source){for(const k of Object.keys(counters()))target[k]+=source[k];return target}
const avg=(total,n)=>n?total/n:null;
function metrics(c){return {...c,modelMean:avg(c.modelScore,c.approved),modelPassRate:avg(100*c.modelPassed,c.approved),facultyMean:avg(c.facultyScore,c.facultyScored),facultyCoverage:avg(100*c.facultyScored,c.approved),competencyRate:avg(100*c.thresholdMet,c.thresholdAssessed),competencyGap:c.thresholdAssessed-c.thresholdMet}}
export function qualityRoom(model){
 const lab=model.config.lab,counts=counters(),months=new Map(),criteria=new Map();
 for(const learner of model.learners)for(const attempt of learner.attempts){
  if(attempt.status!=='reviewed'||attempt.review?.decision!=='approved')continue;
  const r=attempt.review,a=attempt.assessment;if(!number(a?.score)||typeof a.passed!=='boolean')continue;
  const c=counters();c.approved=1;c.modelScore=a.score;c.modelPassed=Number(a.passed);
  if(number(r.rubricScore)){c.facultyScored=1;c.facultyScore=r.rubricScore}
  if(number(r.competencyThreshold)&&r.competencyThreshold>0&&typeof r.competencyMet==='boolean'&&c.facultyScored){c.thresholdAssessed=1;c.thresholdMet=Number(r.competencyMet)}
  add(counts,c);
  if(Number.isFinite(r.at)&&Number.isFinite(new Date(r.at).getTime())){const month=new Date(r.at).toISOString().slice(0,7);if(!months.has(month))months.set(month,counters());add(months.get(month),c)}
  if(r.criteria&&c.facultyScored)for(const criterion of model.config.rubric||[]){const score=r.criteria[criterion.id];if(!number(score))continue;const key=JSON.stringify([lab,criterion.label,criterion.weight]);if(!criteria.has(key))criteria.set(key,{lab,label:criterion.label,weight:criterion.weight,count:0,total:0});const row=criteria.get(key);row.count++;row.total+=score}
 }
 return {counts,months:[...months].map(([month,c])=>({month,...c})),criteria:[...criteria.values()]};
}
export function aggregateQuality(rows){
 const total=counters(),disciplines=new Map(),labs=new Map(),months=new Map(),criteria=new Map();
 const group=(map,key,c)=>{if(!map.has(key))map.set(key,counters());add(map.get(key),c)};
 for(const row of rows){if(!row.quality)continue;const q=row.quality;add(total,q.counts);group(disciplines,DISCIPLINES[row.lab]||row.lab,q.counts);group(labs,row.lab,q.counts);
 for(const m of q.months)group(months,m.month,m);
 for(const c of q.criteria){const key=JSON.stringify([c.lab,c.label,c.weight]);if(!criteria.has(key))criteria.set(key,{lab:c.lab,label:c.label,weight:c.weight,count:0,total:0});const t=criteria.get(key);t.count+=c.count;t.total+=c.total}}
 const grouped=(m,key)=>[...m].map(([name,c])=>({[key]:name,...metrics(c)})).sort((a,b)=>a[key].localeCompare(b[key]));
 return {totals:metrics(total),disciplines:grouped(disciplines,'discipline'),labs:grouped(labs,'lab'),trends:grouped(months,'month'),criteria:[...criteria.values()].map(c=>({...c,mean:avg(c.total,c.count),gap:100-avg(c.total,c.count)})).sort((a,b)=>b.gap-a.gap||a.label.localeCompare(b.label))};
}
