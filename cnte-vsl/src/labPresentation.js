/** Reusable, original visual layer for CNTE-VSL. The scene contains no procedure logic. */
export function createLabMaterials(T){
 const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.58,...extra});
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#d5dcdb';ctx.fillRect(0,0,128,128);let seed=83;for(let i=0;i<2200;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%128;seed=(seed*1664525+1013904223)>>>0;const y=seed%128;ctx.fillStyle=i%2?'#bfcacb33':'#f4f8f744';ctx.fillRect(x,y,1+(i%2),1)}const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(10,8);
 return {wall:material('#e8edeb'),floor:material('#ffffff',{map:texture,roughness:.66}),counter:material('#38494c',{roughness:.35}),cabinet:material('#bac7c7'),door:material('#dce5e4'),steel:material('#a4b5b8',{metalness:.7,roughness:.27}),dark:material('#53676b'),glass:material('#c9e7eb',{transparent:true,opacity:.24,roughness:.12,depthWrite:false,side:T.DoubleSide}),trim:material('#f5f7f5')};
}
export function decorateLaboratory(T,scene,palette,{rearWindow=false}={}){
 const {wall,counter,cabinet,door,steel,dark,glass,trim}=palette;
 const mesh=(parent,g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;parent.add(o);return o};
 const box=(p,w,h,d,m,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cylinder=(p,r,h,m,x,y,z)=>mesh(p,new T.CylinderGeometry(r,r,h,20),m,x,y,z);
 const panelLight=new T.MeshBasicMaterial({color:0xf2fbff});
 // Baseboards and overhead suspended luminaires; no roof obscures overview mode.
 box(scene,12.8,.16,.08,dark,0,.11,-4.85);box(scene,.08,.16,9.6,dark,-6.38,.11,0);
 if(rearWindow){const pane=new T.MeshStandardMaterial({color:'#a9c9d5',roughness:.28});box(scene,5.55,2,.10,dark,.25,2.8,-4.88);box(scene,5.35,1.8,.11,pane,.25,2.8,-4.80);for(const x of [-1.5,.25,2])box(scene,.065,1.8,.14,trim,x,2.8,-4.72);box(scene,5.35,.065,.14,trim,.25,2.8,-4.72);}
 for(const x of [-3.6,0,3.6]){box(scene,1.65,.11,.62,dark,x,4.42,-2.85);box(scene,1.48,.032,.48,panelLight,x,4.35,-2.85);}
 // Rear counter/cabinets are behind the traversable aisle. No interactive apparatus is duplicated.
 const back=new T.Group();back.position.set(0,0,-4.32);scene.add(back);
 box(back,4.9,.91,.70,cabinet,0,.49,0);box(back,5.03,.10,.80,counter,0,1.01,0);
 for(let i=0;i<6;i++){const x=-2.04+i*.82;box(back,.78,.69,.055,door,x,.50,.38);box(back,.24,.043,.075,steel,x,.77,.43);box(back,.78,.11,.06,dark,x,.13,.38);}
 // Wall-mounted glass-door cabinets with inert display glassware.
 for(const [x,w] of [[-5.65,.87],[3.72,.9],[4.75,.9],[5.78,.9]]){
  const g=new T.Group();g.position.set(x,2.85,-4.54);scene.add(g);box(g,w,1.53,.42,cabinet,0,0,0);box(g,w-.14,1.36,.045,glass,0,0,.24);for(const y of [-.53,.09,.65])box(g,w-.13,.045,.36,trim,0,y,.01);box(g,.055,.42,.06,steel,w*.32,0,.29);
  for(const y of [-.35,.27])for(const z of [-.09,.04]){const a=(z<0?-1:1)*w*.2;cylinder(g,.075,.24,glass,a,y,z);cylinder(g,.078,.018,steel,a,y+.125,z);}
 }
 // Utility rails and safety-themed signage (non-procedural).
 box(scene,2.6,.09,.08,steel,-6.33,1.48,.2);for(let i=0;i<4;i++)box(scene,.05,.15,.15,dark,-6.28,1.49,-.8+i*.6);
 const wallAccent=box(scene,.035,.58,1.4,panelLight,-6.36,2.45,2.6);wallAccent.castShadow=false;
 // A pair of stools tucked behind the rear counter; they do not obstruct the aisle.
 for(const x of [-1.55,1.55]){const g=new T.Group();g.position.set(x,0,-3.75);scene.add(g);cylinder(g,.31,.07,dark,0,.44,0);for(const dx of [-.18,.18])for(const dz of [-.18,.18])box(g,.045,.40,.045,steel,dx,.22,dz);}
 return {box,cylinder};
}
export function detailStation(T,group,palette,width,depth,{compact=false}={}){
 const {door,steel,dark}=palette,mesh=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o};
 const count=Math.max(2,Math.round(width/.85));const panel=width/count;
 for(let i=0;i<count;i++){const x=-width/2+panel*(i+.5);mesh(panel-.06,compact?.46:.68,.045,door,x,compact?.39:.50,depth/2+.027);mesh(Math.min(.29,panel*.55),.045,.076,steel,x,compact?.55:.76,depth/2+.068);}
 mesh(width-.14,.10,.06,dark,0,.12,depth/2+.031);
}
/** Eye camera offset is relative to the demonstrator's actual forward direction. */
export function eyeCameraPose(T,avatar,yawOffset=0){const angle=avatar.rotation.y+yawOffset,forward=new T.Vector3(Math.sin(angle),0,Math.cos(angle));const position=avatar.position.clone().add(new T.Vector3(0,1.66,0)).addScaledVector(forward,-.08);const look=position.clone().addScaledVector(forward,3).add(new T.Vector3(0,-.42,0));return {position,look};}
export function guideStep(state,progress,cleaned){const done=[...progress,cleaned];const current=done.findIndex(v=>!v);return {completed:done.filter(Boolean).length,total:done.length,current:current<0?done.length:current+1,finished:current<0,target:state.targetMl};}

/** Optional camera and non-invasive guide layer for the existing spatial rooms.
 * The room's own inspection controls and simulation state remain authoritative. */
export function attachRoomPresentation(T,{camera,rig,avatar,clearClose,rotateIds=['left','right'],initialEye=true}){
 const world=document.querySelector('.world'),toolbar=world.querySelector('.camera');document.body.classList.add('flagship-lab');
 const button=(id,text)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;return b};
 const eyeButton=button('eyeLevelView','Eye-level view'),focusButton=button('focusRoom','Focus laboratory');focusButton.setAttribute('aria-pressed','false');toolbar.prepend(eyeButton);toolbar.append(focusButton);
 const hud=document.createElement('div');hud.className='scene-guide';hud.setAttribute('aria-hidden','true');hud.innerHTML='<div class="guide-emblem"><span>CNTE</span></div><div class="guide-body"><div class="guide-kicker"><span>LAB GUIDE</span><span class="room-guide-step">Practical</span></div><div class="room-guide-text">Preparing laboratory…</div><div class="guide-track"><div class="room-guide-progress"></div></div></div>';world.append(hud);
 const text=hud.querySelector('.room-guide-text'),step=hud.querySelector('.room-guide-step'),progress=hud.querySelector('.room-guide-progress');let eye=initialEye,yaw=0,eyeFov=68,lastSync=0;
 eyeButton.onclick=()=>{clearClose();eye=true;yaw=0;};document.getElementById('overview').addEventListener('click',()=>{eye=false;yaw=0;});
 for(const [i,id] of rotateIds.entries())document.getElementById(id)?.addEventListener('click',()=>{if(eye){clearClose();yaw+=i?.28:-.28;}});
 for(const [id,delta] of [['zoomIn',-5],['zoomOut',5]])document.getElementById(id)?.addEventListener('click',()=>{if(eye)eyeFov=Math.max(45,Math.min(82,eyeFov+delta));});
 focusButton.onclick=()=>{const active=document.body.classList.toggle('focus-lab');focusButton.setAttribute('aria-pressed',String(active));focusButton.textContent=active?'Show notebook':'Focus laboratory';};
 function sync(){const all=[...document.querySelectorAll('#steps li')],done=all.filter(li=>li.classList.contains('done')).length,next=all.find(li=>!li.classList.contains('done'));step.textContent=all.length?(done===all.length?'Practical complete':('Step '+(all.indexOf(next)+1)+' of '+all.length)):'Practical';const message=document.getElementById('coach')?.textContent?.trim();text.textContent=message||next?.textContent||'Explore the laboratory.';progress.style.width=(all.length?100*done/all.length:0)+'%';}
 return {resetAngle(){yaw=0;},render(close,orbit){const active=eye&&!close;rig.setEyeView(active);const fov=active?eyeFov:40;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}if(active){const pose=eyeCameraPose(T,avatar,yaw);camera.position.copy(pose.position);camera.lookAt(pose.look)}else orbit();const now=performance.now();if(now-lastSync>250){lastSync=now;sync();}}};
}
