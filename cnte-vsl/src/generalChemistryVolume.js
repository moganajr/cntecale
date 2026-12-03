// Incremental final-volume teaching model. Partial solvent is represented by
// a nominal 20 mL after quantitative transfer; no fluid dynamics are claimed.
export function newVolumeStation(){return {ml:20,observed:null,eyeLevel:false,locked:false};}
export function addVolume(s,ml){if(s.locked||![.1,1,5,10,20].includes(ml))return false;s.ml=Math.round((s.ml+ml)*10)/10;s.observed=null;s.eyeLevel=false;return true;}
export function readVolume(s,observed,eyeLevel){if(s.locked||!eyeLevel||!Number.isFinite(observed)||Math.abs(observed-s.ml)>.11)return false;s.observed=observed;s.eyeLevel=true;return true;}
export function finalizeVolume(s,target=100){if(s.locked||!s.eyeLevel||s.observed===null||Math.abs(s.ml-target)>.5||Math.abs(s.observed-s.ml)>.11)return null;return s.ml;}
