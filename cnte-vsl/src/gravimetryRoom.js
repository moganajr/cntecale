import {newGravRoom,gravAction,gravAnalysis,gravAssessment,gravGuide} from './gravimetryPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newGravRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const X=i=>55+75*i,Y=v=>170-(v-12)*25;add('path',{d:'M55 15V170H300',stroke:'#53687a',fill:'none'});for(const v of [12,14,16,18])add('text',{x:48,y:Y(v)+4,'text-anchor':'end','font-size':11},v);add('text',{x:55,y:12,'font-size':11},'Gross mass (g)');for(const [i,label] of ['Initial','Stage 1','Stage 2','Stage 3'].entries())add('text',{x:X(i),y:190,'text-anchor':'middle','font-size':10},label);const a=[s.wet,...s.dry];for(const [i,v] of a.entries()){if(v===null)continue;if(i>0)add('line',{x1:X(i-1),y1:Y(a[i-1]),x2:X(i),y2:Y(v),stroke:'#168066','stroke-width':2});add('circle',{cx:X(i),cy:Y(v),r:4,fill:'#168066'});add('text',{x:X(i),y:Y(v)-8,'text-anchor':'middle','font-size':10},v.toFixed(3))}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'gravimetry',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:gravAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual sample assignment.':'Estimate mass loss of '+state.sampleLabel+'.';
 $('guide').textContent=allowed()?gravGuide(state):'';
 $('calibration').textContent='Reference: '+(state.reference??'pending')+' g | Empty dish: '+(state.tare?.toFixed(3)??'pending')+' g';$('comparison').textContent='Virtual mass-change stage '+state.stage+'/3';$('selectedWave').textContent=state.loaded?'Sample positioned':state.container?'Empty dish positioned':'Balance ready';drawGraph(state);
 $('readings').textContent='Initial: '+(state.wet?.toFixed(3)??'pending')+' g | Stages: '+(state.dry.map(v=>v.toFixed(3)).join(', ')||'pending')+' g';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?gravAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Initial net mass '+analysis.wet+' g; final net mass '+analysis.dry+' g; mass loss '+analysis.loss+' g ('+analysis.percentage.toFixed(2)+'%); final stage change '+analysis.lastChange+' g. Illustrative stability indicator. Resolution-only standard uncertainty (independent 0.001 g rounding): '+analysis.resolutionUncertainty.toFixed(4)+' percentage points; not a complete uncertainty budget.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=gravAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newGravRoom($('sample').value);$('concentration').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:gravAnalysis(state),assessment:gravAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-gravimetry-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'gravimetry',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual analytical balance');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const reference=bottle(-2.2,'#a0cce2','reference','20 g REF'),dish=bind(cyl(.30,.10,steel,-1.55,.35,-.65),'container','EMPTY DISH'),sample=bottle(-.9,'#66b6ac','load','SAMPLE');label('DISH',-1.55,.55,-.39,.6,.18);
 box(2.9,.36,1.6,steel,.80,.44,0);box(2.75,.12,1.45,dark,.80,.69,0);const chamber=cyl(.46,.10,steel,.30,.82,0);const cover=box(.85,.06,.85,glass,.30,.93,0);const placedDish=cyl(.38,.12,steel,.30,.94,0),mass=cyl(.28,.2,mat('#d2b67a'),.30,1.10,0);
 const tareButton=bind(box(.40,.1,.24,mat('#74b8ec'),1.04,.81,.54),'tare','Record empty mass');label('EMPTY',1.04,.86,.71,.5,.15);
 const advance=bind(box(.45,.12,.4,mat('#e8c56d'),2.03,.67,.25),'advance','Advance virtual stage');label('STAGE',2.03,.83,.48,.5,.16);
 const display=mesh(new T.PlaneGeometry(1.35,.40),screen,1.12,.45,.81);bind(display,'measure','Capture mass');
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[reference,'reference'],[dish,'container'],[sample,'load']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the balance pan.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{placedDish.visible=s.container;mass.visible=s.loaded;mass.scale.y=1-s.stage*.12;cover.visible=!s.container;ctx.fillStyle='#122a31';ctx.fillRect(0,0,512,160);ctx.fillStyle='#aaffe1';ctx.font='bold 42px monospace';ctx.textAlign='center';const reading=s.dry.at(-1)??s.wet??s.tare??s.reference;ctx.fillText(reading==null?'READY':reading.toFixed(3)+' g',256,95);texture.needsUpdate=true;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});