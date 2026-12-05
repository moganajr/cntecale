import {newFluidRoom,fluidAction,fluidAnalysis,fluidAssessment,fluidGuide} from './fluidPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newFluidRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){for(const [id,rows,xKey,yKey,xMax,yMax,xLabel,yLabel] of [['graph',s.pressure,'depth','gauge',.3,4000,'Depth (m)','Gauge pressure (Pa)'],['buoyGraph',s.buoyancy,'volume','force',200,2.5,'Displaced volume (mL)','Buoyant force (N)']]){const plot=$(id),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const X=v=>55+245*v/xMax,Y=v=>170-135*v/yMax;add('path',{d:'M55 20V170H315',stroke:'#53687a',fill:'none'});for(const f of [0,1/3,2/3,1]){add('text',{x:X(f*xMax),y:184,'text-anchor':'middle','font-size':10},Number((f*xMax).toFixed(2)));add('text',{x:48,y:Y(f*yMax)+4,'text-anchor':'end','font-size':10},Number((f*yMax).toFixed(2)))}add('text',{x:55,y:16,'font-size':11},yLabel);add('text',{x:145,y:201,'font-size':11},xLabel);for(const r of rows)add('circle',{cx:X(r[xKey]),cy:Y(r[yKey]),r:5,fill:'#168066'});if(rows.length>=2){const slope=rows.reduce((n,r)=>n+r[xKey]*r[yKey],0)/rows.reduce((n,r)=>n+r[xKey]**2,0);add('line',{x1:X(0),y1:Y(0),x2:X(xMax),y2:Y(slope*xMax),stroke:'#168066','stroke-width':2})}}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'fluid',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:fluidAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Compare pressure and buoyancy in the assigned synthetic liquid.';
 $('guide').textContent=allowed()?fluidGuide(state):'';
 $('calibration').textContent='Probe depth '+(state.depth??'pending')+' m';$('comparison').textContent=state.volume!==null?'Displaced volume '+state.volume+' mL':'No displacement selected';$('selectedWave').textContent=state.mounted?'Probe mounted':'Probe not mounted';drawGraph(state);
 $('readings').textContent='Gauge: '+(state.pressure.map(v=>v.depth+' m: '+v.gauge+' Pa').join(' | ')||'pending')+'; Buoyancy: '+(state.buoyancy.map(v=>v.volume+' mL: '+v.force.toFixed(4)+' N').join(' | ')||'pending');
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?fluidAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Estimated density '+analysis.density.toFixed(2)+' kg/m³; pressure-depth slope '+analysis.pressureSlope+' Pa/m; predicted buoyant force '+analysis.predictedForce.toFixed(4)+' N; observed '+analysis.observedForce.toFixed(4)+' N. Ideal open-tank model.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration,#energy').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber+':'+$('energy').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=fluidAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newFluidRoom($('sample').value);$('concentration').value='';$('energy').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:fluidAnalysis(state),assessment:fluidAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-fluid-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'fluid',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual open liquid tank');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(cyl(.09,.72,mat('#a6c7d5'),-2.2,.62,-.65),'mount','VIRTUAL PROBE');label('PROBE',-2.2,1.05,-.39,.7,.18);
 const chamber=box(.70,.10,.74,blue,-.75,.42,0),cover=box(.75,.06,.76,glass,-.75,.51,0);
 const tankX=.35,tankZ=0;box(2.0,.12,1.35,steel,tankX,.38,tankZ);for(const x of [-.66,1.36])box(.045,1.7,1.35,glass,x,1.27,0);for(const z of [-.67,.67])box(2.0,1.7,.045,glass,tankX,1.27,z);
 const liquid=box(1.93,1.3,1.27,mat('#58c1dc',{transparent:true,opacity:.48}),tankX,1.09,0);const surface=box(1.93,.025,1.27,mat('#8de2e6',{transparent:true,opacity:.65}),tankX,1.752,0);
 const probe=bind(cyl(.06,.95,steel,-.13,1.8,0),'measure','Capture gauge pressure');const bulb=mesh(new T.SphereGeometry(.14,20,12),mat('#c8a95d'),-.13,1.4,0);
 const displaced=bind(box(.34,.4,.34,mat('#e7b46c'),.8,1.4,0),'float','Capture buoyant force');const ruler=box(.10,1.6,.05,mat('#e9d6a6'),-1.0,1.25,.50);for(let i=0;i<=8;i++)box(.12,.018,.06,dark,-1.0,.62+i*.15,.54);
 const capture=bind(box(.56,.22,.5,mat('#76c6a7'),1.95,.36,.48),'measure','Capture virtual gauge');label('READ',1.95,.59,.75,.7,.19);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the fluid stand.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{probe.visible=s.mounted;bulb.visible=s.mounted;cover.visible=!s.mounted;const d=s.depth??s.pressure.at(-1)?.depth??0;probe.position.y=1.752-d*3.4+.44;bulb.position.y=1.752-d*3.4;displaced.visible=s.volume!==null||s.buoyancy.length>0;displaced.scale.y=(s.volume??s.buoyancy.at(-1)?.volume??100)/100;displaced.position.y=1.2;const rise=(s.volume??s.buoyancy.at(-1)?.volume??0)/3000;surface.position.y=1.752+rise;liquid.scale.y=(1.3+rise)/1.3;liquid.position.y=1.09+rise/2;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});