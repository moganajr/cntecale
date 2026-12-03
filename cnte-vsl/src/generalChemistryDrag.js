// Map explicit compatible apparatus drops to the existing chemistry actions.
export function chemistryDropAction(state,source,destination){
 if(!state.ppe)return null;
 const route={reference:['balance','calibrate'],vessel:['balance','container'],reagent:['vessel','weigh'],beaker:['flask','transfer'],water:['flask','fill']}[source];
 if(!route||route[0]!==destination)return null;
 const kind=route[1];
 const permitted={calibrate:!state.container&&!state.massG,container:state.calibrated&&!state.container,weigh:state.tared&&!state.transferred,transfer:state.dissolved&&!state.transferred,fill:state.transferred&&!state.volumeMl&&!state.mixed};
 return permitted[kind]?kind:null;
}
