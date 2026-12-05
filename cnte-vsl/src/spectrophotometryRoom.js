import {newSpectroRoom,spectroAction,spectroAnalysis,spectroAssessment,spectroGuide} from './spectrophotometryPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newSpectroRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;plot.append(el);return el};const X=c=>45+c*30,Y=a=>170-a*180;add('path',{d:'M45 10V170H300',stroke:'#476070',fill:'none'});for(const c of [0,2,4,6,8])add('text',{x:X(c),y:188,'text-anchor':'middle','font-size':10},String(c));for(const a of [0,.2,.4,.6,.8])add('text',{x:40,y:Y(a)+4,'text-anchor':'end','font-size':10},a.toFixed(1));add('text',{x:145,y:205,'font-size':11},'Concentration (mg/L)');add('text',{x:50,y:12,'font-size':11},'Absorbance');if(s.zero!==null)add('circle',{cx:X(0),cy:Y(s.zero),r:4,fill:'#168066'});for(const v of s.standards)add('circle',{cx:X(v.concentration),cy:Y(v.absorbance),r:5,fill:'#168066'});if(s.standards.length===3){const m=s.standards.reduce((n,v)=>n+v.concentration*(v.absorbance-s.zero),0)/s.standards.reduce((n,v)=>n+v.concentration**2,0);add('line',{x1:X(0),y1:Y(s.zero),x2:X(8),y2:Y(s.zero+8*m),stroke:'#168066','stroke-width':2})}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'spectrophotometry',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:spectroAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual sample assignment.':'Estimate concentration of '+state.sampleLabel+'.';
 $('guide').textContent=allowed()?spectroGuide(state):'';
 $('calibration').textContent='Blank: '+(state.zero??'pending')+' | Standards: '+state.standards.map(v=>v.concentration+' mg/L: '+v.absorbance.toFixed(3)).join(' | '); $('comparison').textContent=state.scan?'Synthetic reference response: 520 nm = 0.320; 650 nm = 0.100':'Compare wavelengths to see responses.'; $('selectedWave').textContent=state.wavelength?state.wavelength+' nm':'Not selected'; drawGraph(state);
 $('readings').textContent=state.readings.length?state.readings.map((v,i)=>'Trial '+(i+1)+': '+v.toFixed(3)).join(' · '):'No readings.';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?spectroAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Calibration slope '+analysis.slope+' L/mg; concentration '+analysis.concentration.toFixed(2)+' mg/L; repeatability half-range '+analysis.halfRange.toFixed(2)+' mg/L (not a complete uncertainty budget).':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=spectroAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newSpectroRoom($('sample').value);$('concentration').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:spectroAnalysis(state),assessment:spectroAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-spectrophotometry-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'spectrophotometry',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual optical instrument and reference bottles');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const blank=bottle(-2.2,'#a0cce2','zero','BLANK'),std2=bottle(-1.55,'#eaca91','standard:2','2 mg/L'),standard=bottle(-.9,'#dfbc66','standard:4','4 mg/L'),std8=bottle(-.25,'#b87839','standard:8','8 mg/L'),sample=bottle(-1.3,'#66b6ac','load','SAMPLE',.62);
 box(2.3,.56,1.7,steel,.95,.49,0);box(2.15,.35,1.55,dark,.95,.92,0);const chamber=bind(box(.7,.12,.65,glass,.30,1.18,-.05),'measure','Cuvette chamber / measure');const cover=box(.78,.09,.72,blue,.30,1.28,-.05);const droplet=cyl(.20,.34,mat('#7de4de',{transparent:true,opacity:.8}),.30,1.26,-.05);
 const beam=box(.72,.045,.045,new T.MeshBasicMaterial({color:'#5bff80'}),.30,1.32,-.05);beam.visible=false;const display=mesh(new T.PlaneGeometry(1.25,.39),screen,1.08,.93,.79);bind(display,'measure','Read display');const clean=bind(box(.45,.08,.34,mat('#e8c56d'),1.75,1.12,.44),'clean','Clear virtual chamber');label('CLEAR',1.75,1.05,.82,.5,.16);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[blank,'zero'],[std2,'standard:2'],[standard,'standard:4'],[std8,'standard:8'],[sample,'load']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the optical station.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{beam.visible=s.loaded&&!!s.wavelength;beam.material.color.set(s.wavelength===650?'#ff4141':'#5bff80');droplet.visible=s.loaded;cover.position.z=s.loaded?-.55:-.05;cover.position.y=s.loaded?1.43:1.28;cover.rotation.x=s.loaded?-.65:0;ctx.fillStyle='#122a31';ctx.fillRect(0,0,512,160);ctx.fillStyle='#aaffe1';ctx.font='bold 48px monospace';ctx.textAlign='center';const reading=s.readings.at(-1)??s.standards.at(-1)?.absorbance??s.zero;ctx.fillText(reading===null||reading===undefined?'READY':reading.toFixed(3),256,100);texture.needsUpdate=true;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});