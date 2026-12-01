const ID=/^[a-z][a-z0-9-]{0,63}$/;const MAX_RESULT_BYTES=65536;
export function runSpecialistTaskEvaluations({tasks,adapters,evaluationAuthorized=false}){
 if(!Array.isArray(tasks)||!Array.isArray(adapters))throw new TypeError("Specialist evaluation requires task and adapter arrays");
 if(evaluationAuthorized!==true)return{schemaVersion:1,mode:"evaluation-only",status:"blocked-evaluation-not-authorized",requestedTasks:tasks.length,evaluatedTasks:0,passed:0,failed:0,blocked:tasks.length,results:[],safety:{sourceWrites:false,arbitraryCodeExecution:false,shellCommands:false,dependencyChanges:false,workflowChanges:false,hardwareControl:false,automaticMerge:false,automaticRelease:false}};
 const ids=new Set();for(const a of adapters){if(!a||!ID.test(a.id||"")||typeof a.supports!=="function"||typeof a.execute!=="function"||ids.has(a.id))throw new TypeError("Invalid or duplicate trusted evaluation adapter");ids.add(a.id);}
 const results=tasks.map(task=>{const taskId=task?.taskId||null;if(!task||!ID.test(task.domain||"")||!ID.test(task.workstream||""))return{taskId,status:"blocked-invalid-task-contract"};
 const matches=adapters.filter(a=>a.supports(task));if(matches.length!==1)return{taskId,status:matches.length?"blocked-ambiguous-adapter":"blocked-no-specialist-adapter"};
 try{const value=matches[0].execute(),serialized=JSON.stringify(value);if(serialized===undefined||Buffer.byteLength(serialized,"utf8")>MAX_RESULT_BYTES)return{taskId,adapterId:matches[0].id,status:"failed-invalid-or-oversized-result"};
 return{taskId,adapterId:matches[0].id,status:"passed",evidence:{schemaVersion:1,checks:[{id:"specialist-reference-evaluation",status:"passed",summary:"Trusted deterministic specialist evaluation completed; result is bounded and JSON-serializable."}]},result:JSON.parse(serialized)};
 }catch(error){return{taskId,adapterId:matches[0].id,status:"failed",error:String(error?.message||error).slice(0,1000)};}});
 const passed=results.filter(x=>x.status==="passed").length,failed=results.filter(x=>x.status==="failed"||x.status==="failed-invalid-or-oversized-result").length,blocked=results.length-passed-failed;
 return{schemaVersion:1,mode:"evaluation-only",status:failed||blocked?"incomplete":"passed",requestedTasks:tasks.length,evaluatedTasks:results.length,passed,failed,blocked,results,safety:{sourceWrites:false,arbitraryCodeExecution:false,shellCommands:false,dependencyChanges:false,workflowChanges:false,hardwareControl:false,automaticMerge:false,automaticRelease:false}};
}
