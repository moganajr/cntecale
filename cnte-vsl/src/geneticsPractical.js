/** Abstract Mendelian probability with invented letter tokens only; no real organisms or genetic manipulation. */
export const GENETICS_CASES=Object.freeze({
 'tokens-a':Object.freeze({rows:['A','a'],cols:['A','a']}),
 'tokens-b':Object.freeze({rows:['A','a'],cols:['a','a']}),
 'tokens-c':Object.freeze({rows:['AB','Ab','aB','ab'],cols:['AB','Ab','aB','ab']})
});
export const GENETICS_ASSIGNMENTS=Object.freeze(Object.keys(GENETICS_CASES).map(id=>Object.freeze({id,prompt:'Complete the fictional token grid and calculate the percentage of outcomes displaying every dominant symbol.'})));
export function combineTokens(a,b){return [...a].map((x,i)=>[x,b[i]].sort((u,v)=>u===v?0:u===u.toUpperCase()?-1:1).join('')).join('')}
export function newGeneticsRoom(id='tokens-a'){
 if(!Object.hasOwn(GENETICS_CASES,id))throw Error('Unknown fictional token assignment');
 const {rows,cols}=GENETICS_CASES[id];return {caseId:id,rows:[...rows],cols:[...cols],prepared:false,cells:Array(rows.length*cols.length).fill(null),reported:null,records:[]};
}
export function geneticsAnalysis(s){const outcomes=s.rows.flatMap(a=>s.cols.map(b=>combineTokens(a,b))),distribution={};for(const key of outcomes)distribution[key]=(distribution[key]??0)+1;const dominant=outcomes.filter(x=>[...x].filter((_,i)=>i%2===0).every(c=>c===c.toUpperCase())).length;return {outcomes,distribution,dominant,percentage:100*dominant/outcomes.length,simulationOnly:true}}
export function geneticsAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid virtual action');if(s.records.length)return 'Observation locked';
 if(id==='prepare'){s.prepared=true;return 'Fictional token grid prepared'}if(!s.prepared)return 'Prepare the grid first';
 const cell=/^cell:(\d{1,2}):([AaBb]{2,4})$/.exec(id);if(cell){const i=Number(cell[1]),v=cell[2],valid=s.rows[0].length===2?/^(AA|Aa|aa)(BB|Bb|bb)$/:/^(AA|Aa|aa)$/;if(i>=s.cells.length||!valid.test(v))throw Error('Invalid token entry');s.cells[i]=v;return 'Grid entry saved'}
 if(/^calculate:\d{1,3}(?:\.\d{1,2})?$/.test(id)){if(s.cells.some(v=>v===null)||Number(id.slice(10))>100)return 'Complete grid and enter a valid percentage';s.reported=Number(id.slice(10));return 'Percentage entered'}
 if(id==='record'){if(s.cells.some(v=>v===null)||s.reported===null)return 'Complete all entries';s.records.push({simulationOnly:true,cells:[...s.cells],reported:s.reported});return 'Observation saved'}throw Error('Unsupported virtual action');
}
export function geneticsAssessment(s){const a=geneticsAnalysis(s),recorded=s.records.length===1,correct=s.cells.filter((x,i)=>recorded&&x===a.outcomes[i]).length;const score=(s.prepared?10:0)+Math.round(60*correct/s.cells.length)+(recorded&&Math.abs(s.reported-a.percentage)<=.05?30:0);return {score,passed:score===100,checks:{prepared:s.prepared,grid:correct===s.cells.length,percentage:recorded&&Math.abs(s.reported-a.percentage)<=.05}}}
export function geneticsGuide(s){return !s.prepared?'Prepare the fictional grid.':s.cells.some(x=>!x)?'Combine the row and column symbols, writing uppercase before lowercase for each letter.':s.reported===null?'Count outcomes with an uppercase symbol for every letter, divide by all outcomes and multiply by 100.':'Save your observation.'}
export function geneticsStudentState(s){const {caseId,...visible}=s;return visible}
