const ID=/^[a-z][a-z0-9-]{0,63}$/;
const MAX_RESULT_BYTES=65536;
const MAX_RESULT_DEPTH=16;
const MAX_RESULT_NODES=10000;
import {validateSpecialistAcceptance} from "./specialist-independent-validation.mjs";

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
 const ids=new Set();for(const a of adapters){if(!a||!ID.test(a.id||"")||!ID.test(a.domain||"")||!ID.test(a.workstream||"")||typeof a.supports!=="function"||typeof a.execute!=="function"||ids.has(a.id))throw new TypeError("Invalid or duplicate trusted evaluation adapter contract");ids.add(a.id);}
 const taskIds=new Set();for(const task of tasks){if(!task||!ID.test(task.domain||"")||!ID.test(task.workstream||"")||task.taskId!==task.domain+":"+task.workstream||!Array.isArray(task.acceptanceCriteria)||task.acceptanceCriteria.length<2||task.acceptanceCriteria.some(item=>typeof item!=="string"||!item.trim()))throw new TypeError("Invalid specialist task contract");if(taskIds.has(task.taskId))throw new TypeError("Duplicate specialist task identifier");taskIds.add(task.taskId);}
 const results=tasks.map(task=>{const taskId=task.taskId;
 const matches=adapters.filter(a=>a.domain===task.domain&&a.workstream===task.workstream&&a.supports(task));if(matches.length!==1)return{taskId,status:matches.length?"blocked-ambiguous-adapter":"blocked-no-specialist-adapter"};
 try{
  const result=serializeBoundedResult(matches[0].execute());
  const independent=validateSpecialistAcceptance({domain:task.domain,workstream:task.workstream,result});
  const acceptanceCriteria=task.acceptanceCriteria.map((description,index)=>({criterionId:task.workstream+"-criterion-"+(index+1),description,...independent.criteria[index]}));
  const failedCriteria=independent.failed,unverifiedAcceptanceCriteria=independent.notEvaluated;
  return{taskId,adapterId:matches[0].id,status:failedCriteria?"failed-independent-reference-check":unverifiedAcceptanceCriteria?"passed-reference-only":"passed-independent-reference-check",qualification:"not-engineering-qualified",acceptanceCriteriaEvaluated:true,acceptanceCriteria,passedAcceptanceCriteria:independent.passed,failedAcceptanceCriteria:failedCriteria,unverifiedAcceptanceCriteria,evidence:{schemaVersion:1,validatorId:independent.validatorId,qualification:independent.qualification,checks:acceptanceCriteria.map(c=>({id:c.criterionId,status:c.status,summary:c.reason}))},result};
 }catch(error){return{taskId,adapterId:matches[0].id,status:"failed-invalid-result",error:String(error?.message||error).slice(0,1000)};}});
 const passed=results.filter(x=>x.status==="passed-reference-only"||x.status==="passed-independent-reference-check").length,failed=results.filter(x=>x.status==="failed"||x.status==="failed-invalid-result"||x.status==="failed-independent-reference-check").length,blocked=results.filter(x=>x.status==="blocked-no-specialist-adapter"||x.status==="blocked-ambiguous-adapter").length;
 return{schemaVersion:1,mode:"evaluation-only",status:failed||blocked?"incomplete":"reference-evaluations-passed-not-engineering-qualified",qualification:"not-engineering-qualified",engineeringAcceptanceCriteriaVerified:false,requestedTasks:tasks.length,evaluatedTasks:results.length,passed,failed,blocked,results,safety:{sourceWrites:false,arbitraryCodeExecution:false,shellCommands:false,dependencyChanges:false,workflowChanges:false,hardwareControl:false,automaticMerge:false,automaticRelease:false}};
}
