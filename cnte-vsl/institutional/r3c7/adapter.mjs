// Inject a pg-compatible Pool configured for the isolated synthetic DB.
// All actor identities must come from the R3C4 verified OIDC browser session.
const esc=x=>String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles=new Set(['synthetic-student-a','synthetic-student-b','synthetic-lecturer-a','synthetic-lecturer-b','synthetic-head','synthetic-qa','synthetic-admin']);
const routes={'/institutional':'dashboard','/institutional/schedule':'schedule','/institutional/correction-request':'correction-request','/institutional/correction-close':'correction-close','/institutional/cale-preview':'cale-preview','/institutional/cohort-evidence':'cohort-evidence'};
export function createInstitutionalAdapter(pool){
 if(typeof pool?.query!=='function')throw Error('Dedicated isolated PostgreSQL pool required');
 async function request(subject,operation,p={}){
  if(!roles.has(subject))return {status:401,synthetic:true,officialRecords:false,data:{error:'Unassigned synthetic identity'}};
  const r=await pool.query('SELECT vsl7.request($1,$2,$3::jsonb) AS response',[subject,operation,JSON.stringify(p)]);
  const out=r.rows[0]?.response;
  if(out?.synthetic!==true||out.officialRecords!==false||!Number.isInteger(out.status))throw Error('Invalid isolated database response');
  return out;
 }
 async function handle({subject,path,method,parameters,csrf}){
  const op=routes[path]; if(!op)return null;
  if((op==='dashboard'||op==='cale-preview'||op==='cohort-evidence')?method!=='GET':method!=='POST')return {status:405,data:{error:'Method not allowed'}};
  const allowed={dashboard:[],schedule:['cohort','starts','ends'],'correction-request':['evidence','reason'],'correction-close':['id'],'cale-preview':['cohort'],'cohort-evidence':['cohort']}[op];
  if(Object.keys(parameters).some(k=>!allowed.includes(k)))return {status:400,data:{error:'Unexpected parameter'}};
  const result=await request(subject,op,parameters);
  if(op==='dashboard'&&result.status===200)return {...result,html:renderDashboard(result.data,csrf)};
  return result;
 }
 return Object.freeze({request,handle});
}
function renderDashboard(data,csrf){
 const rows=data.cohorts.map(c=>'<tr><td>'+esc(c.id)+'</td><td>'+esc(c.course)+'</td><td>'+esc(c.term)+'</td><td>'+esc(c.enrolled)+'</td><td>'+esc(c.approved)+'</td></tr>').join('');
 const grants=data.roles.map(r=>esc(r.role)+' · '+esc(r.scope)).join('<br>');
 const hidden='<input type="hidden" name="csrf" value="'+esc(csrf)+'">';
 const lecturer=data.roles.filter(r=>r.role==='lecturer').map(r=>r.scope);
 const admin=data.roles.some(r=>r.role==='admin');
 const scheduleCohorts=admin?data.cohorts.map(c=>c.id):lecturer;
 const options=scheduleCohorts.map(c=>'<option>'+esc(c)+'</option>').join('');
 const scheduleForm=options?'<section><h2>Schedule a laboratory</h2><form method="post" action="/institutional/schedule">'+hidden+'<label>Cohort <select name="cohort">'+options+'</select></label><label>Start (UTC) <input name="starts" type="datetime-local" required></label><label>End (UTC) <input name="ends" type="datetime-local" required></label><button>Schedule</button></form></section>':'';
 const links=lecturer.map(c=>'<a href="/institutional/cohort-evidence?cohort='+encodeURIComponent(c)+'">Evidence: '+esc(c)+'</a> <a href="/institutional/cale-preview?cohort='+encodeURIComponent(c)+'">CALE preview: '+esc(c)+'</a>').join('');
 const correction=data.ownEvidence.length||lecturer.length?'<section><h2>Request evidence review</h2><form method="post" action="/institutional/correction-request">'+hidden+'<label>Evidence ID <input name="evidence" required></label><label>Reason <input name="reason" maxlength="500" required></label><button>Request review</button></form></section>':'';
 const close=data.roles.some(r=>r.role==='head')?'<form method="post" action="/institutional/correction-close">'+hidden+'<label>Review ID <input name="id" type="number" required></label><button>Close without changing grade</button></form>':'';
 return '<style>table{width:100%;border-collapse:collapse;font-size:.85rem}th,td{text-align:left;border-bottom:1px solid #d1dfe3;padding:8px}section{margin:1.2rem 0}label{display:block;margin:8px 0}input,select{padding:6px;max-width:100%}main{max-width:1000px!important}</style><p>Academic management · synthetic staging only</p><p>'+grants+'</p><section><h2>Laboratory cohorts</h2><table><thead><tr><th>Cohort</th><th>Course</th><th>Term</th><th>Enrolled</th><th>Approved</th></tr></thead><tbody>'+rows+'</tbody></table></section>'+links+scheduleForm+'<section><h2>Schedule</h2><ul>'+data.schedule.map(s=>'<li>'+esc(s.cohort)+' — '+esc(s.starts)+' to '+esc(s.ends)+'</li>').join('')+'</ul></section><section><h2>My approved evidence</h2><ul>'+data.ownEvidence.map(x=>'<li>'+esc(x.id)+' · '+esc(x.cohort)+' · '+esc(x.score)+'</li>').join('')+'</ul></section>'+correction+'<section><h2>Review requests</h2><ul>'+data.corrections.map(x=>'<li>#'+esc(x.id)+' · '+esc(x.cohort)+' · '+esc(x.state)+'</li>').join('')+'</ul>'+close+'</section><a href="/">Laboratory home</a><form method="post" action="/logout">'+hidden+'<button>Sign out</button></form>';
}
