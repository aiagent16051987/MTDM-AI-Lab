const ID=/^[a-z][a-z0-9-]{0,63}$/;
const MAX_RESULT_BYTES=65536;
const MAX_RESULT_DEPTH=16;
const MAX_RESULT_NODES=10000;

function validateJsonValue(value,{seen=new WeakSet(),depth=0,nodes={count:0}}={}){
 nodes.count+=1;
 if(nodes.count>MAX_RESULT_NODES||depth>MAX_RESULT_DEPTH)throw new Error("Specialist result exceeds structural limits");
 if(value===null||typeof value==="string"||typeof value==="boolean")return;
 if(typeof value==="number"){if(!Number.isFinite(value))throw new Error("Specialist result contains a non-finite number");return;}
 if(typeof value!=="object")throw new Error("Specialist result contains a non-JSON value");
 if(seen.has(value))throw new Error("Specialist result contains a circular reference");
 const prototype=Object.getPrototypeOf(value);
 if(Array.isArray(value)){
  if(prototype!==Array.prototype)throw new Error("Specialist result contains a non-standard array");
 }else{
  if(prototype!==Object.prototype&&prototype!==null)throw new Error("Specialist result contains a non-plain object");
  for(const key of Object.keys(value)){
   if(["__proto__","prototype","constructor"].includes(key))throw new Error("Specialist result contains a reserved property");
   const descriptor=Object.getOwnPropertyDescriptor(value,key);
   if(!descriptor||!("value" in descriptor))throw new Error("Specialist result contains an accessor property");
  }
 }
 seen.add(value);
 for(const child of Array.isArray(value)?value:Object.values(value))validateJsonValue(child,{seen,depth:depth+1,nodes});
 seen.delete(value);
}

function serializeBoundedResult(value){
 validateJsonValue(value);
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Specialist result must be a JSON object");
 const serialized=JSON.stringify(value);
 if(typeof serialized!=="string"||Buffer.byteLength(serialized,"utf8")>MAX_RESULT_BYTES)throw new Error("Specialist result exceeds the byte limit");
 return JSON.parse(serialized);
}

export function runSpecialistTaskEvaluations({tasks,adapters,evaluationAuthorized=false}){
 if(!Array.isArray(tasks)||!Array.isArray(adapters))throw new TypeError("Specialist evaluation requires task and adapter arrays");
 if(evaluationAuthorized!==true)return{schemaVersion:1,mode:"evaluation-only",status:"blocked-evaluation-not-authorized",requestedTasks:tasks.length,evaluatedTasks:0,passed:0,failed:0,blocked:tasks.length,results:[],safety:{sourceWrites:false,arbitraryCodeExecution:false,shellCommands:false,dependencyChanges:false,workflowChanges:false,hardwareControl:false,automaticMerge:false,automaticRelease:false}};
 const ids=new Set();for(const a of adapters){if(!a||!ID.test(a.id||"")||typeof a.supports!=="function"||typeof a.execute!=="function"||ids.has(a.id))throw new TypeError("Invalid or duplicate trusted evaluation adapter");ids.add(a.id);}
 const results=tasks.map(task=>{const taskId=task?.taskId||null;if(!task||!ID.test(task.domain||"")||!ID.test(task.workstream||""))return{taskId,status:"blocked-invalid-task-contract"};
 const matches=adapters.filter(a=>a.supports(task));if(matches.length!==1)return{taskId,status:matches.length?"blocked-ambiguous-adapter":"blocked-no-specialist-adapter"};
 try{
  const result=serializeBoundedResult(matches[0].execute());
  return{taskId,adapterId:matches[0].id,status:"passed-reference-only",qualification:"not-engineering-qualified",evidence:{schemaVersion:1,checks:[{id:"specialist-reference-evaluation",status:"passed",summary:"Trusted deterministic specialist evaluation completed; output passed finite-number, plain-object, depth, node-count and byte-boundary checks."}]},result};
 }catch(error){return{taskId,adapterId:matches[0].id,status:"failed-invalid-result",error:String(error?.message||error).slice(0,1000)};}});
 const passed=results.filter(x=>x.status==="passed-reference-only").length,failed=results.filter(x=>x.status==="failed"||x.status==="failed-invalid-result").length,blocked=results.length-passed-failed;
 return{schemaVersion:1,mode:"evaluation-only",status:failed||blocked?"incomplete":"reference-evaluations-passed-not-engineering-qualified",qualification:"not-engineering-qualified",engineeringAcceptanceCriteriaVerified:false,requestedTasks:tasks.length,evaluatedTasks:results.length,passed,failed,blocked,results,safety:{sourceWrites:false,arbitraryCodeExecution:false,shellCommands:false,dependencyChanges:false,workflowChanges:false,hardwareControl:false,automaticMerge:false,automaticRelease:false}};
}
