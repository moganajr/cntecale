/** Synthetic visible-light food-dye model; not an instrument specification. */
export const SPECTRO_CASES=Object.freeze({'dye-a':3,'dye-b':5,'dye-c':7});
export const SPECTRO_ASSIGNMENTS=Object.freeze(Object.keys(SPECTRO_CASES).map(id=>Object.freeze({id,prompt:'Compare the synthetic optical response at two wavelengths, select the more sensitive wavelength, calibrate and estimate the assigned food-dye concentration.'})));
const round=(n,d=3)=>Number(n.toFixed(d)),slope=w=>w===520?.08:.025;
export function newSpectroRoom(id='dye-a'){if(!Object.hasOwn(SPECTRO_CASES,id))throw Error('Unknown sample');return {caseId:id,sampleLabel:'Virtual food dye '+id.slice(-1).toUpperCase(),ppe:false,scan:false,wavelength:null,zero:null,standards:[],loaded:false,readings:[],cleaned:0,reported:null,records:[]}}
export function spectroAnalysis(s){if(s.standards.length!==3||s.readings.length!==2)return null;const x=s.standards.map(v=>v.concentration),y=s.standards.map(v=>v.absorbance-s.zero),m=x.reduce((n,v,i)=>n+v*y[i],0)/x.reduce((n,v)=>n+v*v,0),mean=(s.readings[0]+s.readings[1])/2;return {slope:round(m,5),concentration:round((mean-s.zero)/m,2),halfRange:round(Math.abs(s.readings[1]-s.readings[0])/2/m,2)}}
export function spectroAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid operation');
 if(s.records.length)return 'Observation locked';
 if(id==='ppe'){s.ppe=true;return 'Station prepared'}
 if(!s.ppe)return 'Prepare station first';
 if(id==='scan'){s.scan=true;return 'Comparison captured'}
 if(/^wave:(520|650)$/.test(id)){if(!s.scan||s.zero!==null)return 'Compare wavelengths before calibration';s.wavelength=Number(id.slice(5));return 'Wavelength selected'}
 if(id==='zero'){if(!s.wavelength||s.standards.length)return 'Select wavelength first';s.zero=.005;return 'Blank captured'}
 if(/^standard:(2|4|8)$/.test(id)){if(s.zero===null||s.loaded||s.readings.length)return 'Blank required';const c=Number(id.slice(9));if(!s.standards.some(v=>v.concentration===c))s.standards.push({concentration:c,absorbance:round(s.zero+slope(s.wavelength)*c)});return 'Standard captured'}
 if(id==='load'){if(s.standards.length!==3||s.loaded||s.readings.length>=2||s.cleaned!==s.readings.length)return 'Complete calibration and clear chamber';s.loaded=true;return 'Sample inserted'}
 if(id==='measure'){if(!s.loaded||s.readings.length!==s.cleaned||s.readings.length>=2)return 'Measurement unavailable';s.readings.push(round(s.zero+slope(s.wavelength)*SPECTRO_CASES[s.caseId]+(s.readings.length?.004:-.004)));return 'Reading captured'}
 if(id==='clean'){if(!s.loaded||s.readings.length!==s.cleaned+1)return 'Complete measurement';s.loaded=false;s.cleaned++;return 'Chamber cleared'}
 if(/^calculate:\d{1,2}(?:\.\d{1,2})?$/.test(id)){const v=Number(id.slice(10));if(s.cleaned!==2||v>20)return 'Complete both trials';s.reported=v;return 'Estimate entered'}
 if(id==='record'){if(s.reported===null||s.cleaned!==2)return 'Complete notebook';s.records.push({simulationOnly:true,sample:s.sampleLabel,wavelength:s.wavelength,blank:s.zero,standards:s.standards.map(v=>({...v})),readings:[...s.readings],reported:s.reported});return 'Observation saved'}
 throw Error('Unsupported virtual operation')
}
export function spectroAssessment(s){const a=spectroAnalysis(s),checks={safety:s.ppe,scan:s.scan,wavelength:s.wavelength===520,blank:s.zero!==null,calibration:s.standards.length===3,repeats:s.readings.length===2,cleanup:s.cleaned===2,calculation:!!a&&s.records.length===1&&Math.abs(s.reported-a.concentration)<=.2},weights={safety:10,scan:10,wavelength:10,blank:10,calibration:20,repeats:15,cleanup:10,calculation:15};const score=Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {score,passed:score===100,checks}}
export function spectroGuide(s){if(!s.ppe)return 'Prepare station.';if(!s.scan)return 'Compare the synthetic response at both wavelengths.';if(!s.wavelength)return 'Choose the wavelength with greater response.';if(s.zero===null)return 'Measure blank.';if(s.standards.length<3)return 'Measure each calibration standard.';if(s.loaded)return s.readings.length===s.cleaned?'Read absorbance.':'Clear the chamber.';if(s.readings.length<2)return 'Insert the sample.';if(s.reported===null)return 'Use the blank-corrected mean absorbance divided by the calibration slope.';return 'Save the observation.'}
export function spectroStudentState(s){const {caseId,...visible}=s;return visible}
