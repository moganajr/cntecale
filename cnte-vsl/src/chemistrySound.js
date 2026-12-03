// Optional local synthesized cues. No microphone, recording or external assets.
export function createChemistrySound(toggle){
 let context=null,enabled=false;
 toggle.addEventListener('change',async()=>{
  enabled=toggle.checked;
  if(!enabled)return;
  try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('Audio unavailable');context??=new Audio();await context.resume()}
  catch{enabled=false;toggle.checked=false}
 });
 function play(kind){
  if(!enabled||context?.state!=='running')return;
  const length=kind==='transfer'?.36:.22,rate=context.sampleRate,buffer=context.createBuffer(1,Math.ceil(length*rate),rate),samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++){const p=i/samples.length;samples[i]=(Math.random()*2-1)*Math.sin(Math.PI*p)*.12}
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  source.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='transfer'?950:kind==='mix'?550:700;gain.gain.value=.10;
  source.connect(filter);filter.connect(gain);gain.connect(context.destination);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()};source.start();
 }
 window.addEventListener('pagehide',()=>{context?.close()},{once:true});
 return {play};
}
