import {aggregateQuality} from './qualityAnalytics.js';
import {FACULTY_LABS,validFacultyIdentity,readFacultyRooms,rememberFacultyRoom,forgetFacultyRoom,summarizeFacultyRoom,combineFacultyRooms} from './facultyAssessment.js';
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
let identity;try{identity=JSON.parse(sessionStorage.getItem('cnte-vsl-spatial-session')||'null')}catch{}
const authorized=validFacultyIdentity(identity);let rooms=authorized?readFacultyRooms(sessionStorage):[],rows=[],busy=false;
const status=text=>$('status').textContent=text,percent=n=>n===null?'Not available':n.toFixed(1)+'%';
for(const [lab,label] of Object.entries(FACULTY_LABS)){const o=node('option',label);o.value=lab;$('lab').append(o)}
const filtered=()=>rows.filter(r=>(!$('lab').value||r.lab===$('lab').value)&&(!$('mode').value||r.mode===$('mode').value));
function render(){
 const selected=filtered(),s=combineFacultyRooms(selected);$('totals').replaceChildren();
 for(const [label,value] of [['Classrooms',s.classrooms],['Learner participations',s.learners],['Attempts',s.attempts],['In progress',s.active],['Awaiting review',s.submitted],['Approved',s.approved],['Returned',s.returned],['Approved mean',percent(s.mean)],['Approved pass rate',percent(s.passRate)]]){const card=node('div','');card.className='faculty-metric';card.append(node('strong',String(value)),node('span',label));$('totals').append(card)}
 $('rows').replaceChildren();for(const r of selected){const tr=node('tr',''),sum=combineFacultyRooms([r]);for(const value of [r.room,FACULTY_LABS[r.lab],r.mode,r.learners,r.active,r.submitted,r.approved,r.returned,percent(sum.mean),percent(sum.passRate)])tr.append(node('td',String(value)));$('rows').append(tr)}
 $('export').disabled=!authorized||busy||!selected.length;renderQuality(selected);
}
function renderQuality(selected){
 const q=aggregateQuality(selected),t=q.totals;
 $('qaSummary').replaceChildren();for(const [label,value] of [['Approved attempts',t.approved],['Faculty scored',t.facultyScored],['Faculty score coverage',percent(t.facultyCoverage)],['Faculty mean',percent(t.facultyMean)],['Threshold assessed',t.thresholdAssessed],['Competency achieved',t.thresholdMet],['Competency achievement rate',percent(t.competencyRate)],['Below threshold',t.competencyGap]]){const card=node('div','');card.className='faculty-metric';card.append(node('strong',String(value)),node('span',label));$('qaSummary').append(card)}
 const table=(id,items,label)=>{$(id).replaceChildren();for(const r of items){const tr=node('tr','');for(const v of [label(r),r.approved,percent(r.modelMean),percent(r.modelPassRate),r.facultyScored,percent(r.facultyMean),r.thresholdAssessed,percent(r.competencyRate),r.competencyGap])tr.append(node('td',String(v)));$(id).append(tr)}};
 table('qaDisciplines',q.disciplines,r=>r.discipline);table('qaLabs',q.labs,r=>FACULTY_LABS[r.lab]);table('qaTrends',q.trends,r=>r.month);
 $('qaCriteria').replaceChildren();for(const r of q.criteria){const tr=node('tr','');for(const v of [FACULTY_LABS[r.lab],r.label,r.weight+'%',r.count,percent(r.mean),percent(r.gap)])tr.append(node('td',String(v)));$('qaCriteria').append(tr)}
 $('qaExport').disabled=!authorized||busy||!selected.length;
}
function renderRooms(){ $('rooms').replaceChildren();for(const r of rooms){const li=node('li',r.room+' — '+FACULTY_LABS[r.spatialLab]),remove=node('button','Remove');remove.type='button';remove.disabled=busy;remove.onclick=()=>{rooms=forgetFacultyRoom(sessionStorage,r.room);rows=rows.filter(x=>x.room!==r.room);renderRooms();render();status('Classroom removed from this tab.')};li.append(remove);$('rooms').append(li)}$('add').disabled=!authorized||busy;$('refresh').disabled=!authorized||busy||!rooms.length}
async function refresh(){if(!authorized||busy)return;busy=true;rows=[];renderRooms();render();status('Loading authorized classroom summaries.');
 const errors=[];await Promise.all(rooms.map(async r=>{try{const res=await fetch('/api/rooms/'+r.room+'/exam',{headers:{Authorization:'Bearer '+r.token},cache:'no-store'});if(!res.ok)throw Error('Classroom unavailable');const model=await res.json();rows.push(summarizeFacultyRoom(r.room,model))}catch{errors.push(r.room)}}));
 rows.sort((a,b)=>a.room.localeCompare(b.room));busy=false;renderRooms();render();status(errors.length?'Loaded '+rows.length+' summaries. Unavailable or unconfigured: '+errors.join(', '):'Loaded '+rows.length+' authorized classroom summaries.');
}
$('add').onclick=async()=>{try{rooms=rememberFacultyRoom(sessionStorage,identity);await refresh()}catch(e){status(e.message)}};
$('refresh').onclick=refresh;$('lab').onchange=$('mode').onchange=render;
$('export').onclick=()=>{const selected=filtered(),payload={format:'cnte-vsl-faculty-assessment-summary-v1',simulationOnly:true,generatedAt:new Date().toISOString(),classrooms:selected.map(({room,quality,...r})=>r),totals:combineFacultyRooms(selected)},u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=node('a','');a.href=u;a.download='cnte-vsl-faculty-assessment-summary.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
$('qaExport').onclick=()=>{const q=aggregateQuality(filtered()),payload={format:'cnte-vsl-quality-assurance-v1',simulationOnly:true,scope:'selected authorized classroom snapshots',generatedAt:new Date().toISOString(),...q},u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=node('a','');a.href=u;a.download='cnte-vsl-quality-assurance.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
renderRooms();render();if(authorized){if(rooms.length)refresh();else status('Add the current authorized lecturer classroom.')}else status('Join a classroom as a lecturer to view faculty summaries.');
