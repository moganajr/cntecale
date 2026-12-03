// Pure contextual guidance; it never performs an experiment action.
export function chemistryGuide(s,v){
 if(!s.ppe)return {station:'safety',text:'Put on protective equipment before operating instruments.'};
 if(!s.calibrated)return {station:'balance',text:'Check the balance with the reference mass.'};
 if(!s.container)return {station:'balance',text:'Place the empty weighing vessel on the balance.'};
 if(!s.tared)return {station:'balance',text:'Tare the empty vessel before weighing.'};
 if(!s.massG)return {station:'balance',text:'Calculate the required mass and select a reagent.'};
 if(!s.dissolved)return {station:'dissolution',text:'Dissolve the weighed reagent in partial solvent.'};
 if(!s.transferred)return {station:'flask',text:'Transfer the dissolved reagent quantitatively.'};
 if(!s.volumeMl){if(v.ml>100.5)return {station:'flask',text:'The flask is overfilled. Restart the preparation.'};return {station:'flask',text:'Approach the calibration mark in small increments and verify the meniscus at eye level.'};}
 if(!s.mixed)return {station:'flask',text:'Mix the solution to obtain uniform concentration.'};
 if(!s.records.length)return {station:'notebook',text:'Record the completed observation.'};
 return {station:'notebook',text:'Review your assessment and export your evidence.'};
}
