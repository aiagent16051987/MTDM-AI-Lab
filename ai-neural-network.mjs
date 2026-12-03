const finite=(x,n)=>{if(typeof x!=="number"||!Number.isFinite(x))throw new TypeError(n+" must be finite");return x;};
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function validateDataset(samples,inputSize){
 if(!Array.isArray(samples)||samples.length<1||samples.length>10000)throw new RangeError("dataset must contain 1–10000 samples");
 for(const [i,s] of samples.entries()){
  if(!Array.isArray(s.input)||s.input.length!==inputSize||!Array.isArray(s.target)||s.target.length!==1)throw new TypeError("sample "+i+" has invalid shape");
  s.input.forEach((x,j)=>finite(x,"input["+j+"]"));s.target.forEach((x,j)=>{finite(x,"target["+j+"]");if(x<0||x>1)throw new RangeError("sigmoid target must be in [0,1]");});
 }
}
export function createMLP({inputSize=2,hiddenSize=3,seed=42}={}){
 if(!Number.isInteger(inputSize)||inputSize<1||inputSize>32||!Number.isInteger(hiddenSize)||hiddenSize<1||hiddenSize>64)throw new RangeError("MLP dimensions exceed bounded limits");
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError("seed must be unsigned 32-bit");
 let state=seed>>>0;const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296-0.5;};
 return {inputSize,hiddenSize,w1:Array.from({length:hiddenSize},()=>Array.from({length:inputSize},()=>rand()*0.4)),b1:Array(hiddenSize).fill(0),
  w2:Array.from({length:hiddenSize},()=>rand()*0.4),b2:0,step:0};
}
function forward(model,input){
 const hidden=model.w1.map((row,i)=>sigmoid(dot(row,input)+model.b1[i]));
 const output=sigmoid(dot(model.w2,hidden)+model.b2);
 return {hidden,output};
}
export function predictMLP(model,input){
 if(!model||!Array.isArray(input)||input.length!==model.inputSize)throw new TypeError("model/input shape mismatch");
 input.forEach((x,i)=>finite(x,"input["+i+"]"));return forward(model,input).output;
}
export function mlpGradients(model,sample){
 validateDataset([sample],model.inputSize);
 const {hidden,output}=forward(model,sample.input),error=output-sample.target[0];
 const delta2=error*output*(1-output);
 const dw2=hidden.map(h=>delta2*h),db2=delta2;
 const delta1=model.w1.map((row,i)=>delta2*model.w2[i]*hidden[i]*(1-hidden[i]));
 return {w1:delta1.map(d=>sample.input.map(x=>d*x)),b1:delta1,w2:dw2,b2:db2,loss:0.5*error*error};
}
function cloneModel(m){return {...m,w1:m.w1.map(r=>[...r]),b1:[...m.b1],w2:[...m.w2]};}
export function trainMLP(model,samples,{epochs=100,learningRate=0.05,optimizer="adam",beta1=0.9,beta2=0.999,epsilon=1e-8}={}){
 if(!model||!Array.isArray(model.w1)||!Array.isArray(model.w2))throw new TypeError("invalid MLP model");
 validateDataset(samples,model.inputSize);
 if(!Number.isInteger(epochs)||epochs<1||epochs>10000)throw new RangeError("epochs must be 1–10000");
 finite(learningRate,"learningRate");if(learningRate<=0||learningRate>1)throw new RangeError("learningRate must be in (0,1]");
 if(!["sgd","momentum","rmsprop","adam"].includes(optimizer))throw new TypeError("unsupported optimizer");
 if(!(beta1>=0&&beta1<1&&beta2>=0&&beta2<1&&epsilon>0))throw new RangeError("invalid optimizer parameters");
 const out=cloneModel(model),state={w1:Array(out.hiddenSize*out.inputSize).fill(0),b1:out.b1.map(()=>0),w2:out.w2.map(()=>0),b2:[0]};
 const second={w1:Array(out.hiddenSize*out.inputSize).fill(0),b1:out.b1.map(()=>0),w2:out.w2.map(()=>0),b2:[0]};
 const history=[];
 for(let epoch=1;epoch<=epochs;epoch++){
  const sums={w1:out.w1.map(r=>r.map(()=>0)),b1:out.b1.map(()=>0),w2:out.w2.map(()=>0),b2:0};
  for(const sample of samples){const g=mlpGradients(out,sample);for(let i=0;i<out.hiddenSize;i++){sums.b1[i]+=g.b1[i];for(let j=0;j<out.inputSize;j++)sums.w1[i][j]+=g.w1[i][j];sums.w2[i]+=g.w2[i];}sums.b2+=g.b2;}
  const n=samples.length;out.step++;
  const update=(key,index,current,grad)=>{
   grad/=n;let next=grad;
   if(optimizer==="momentum"){state[key][index]=beta1*state[key][index]+grad;next=state[key][index];}
   if(optimizer==="rmsprop"){state[key][index]=beta2*state[key][index]+(1-beta2)*grad*grad;next=grad/(Math.sqrt(state[key][index])+epsilon);}
   if(optimizer==="adam"){state[key][index]=beta1*state[key][index]+(1-beta1)*grad;second[key][index]=beta2*second[key][index]+(1-beta2)*grad*grad;
    const m=state[key][index]/(1-beta1**out.step),v=second[key][index]/(1-beta2**out.step);next=m/(Math.sqrt(v)+epsilon);}
   return current-learningRate*next;
  };
  for(let i=0;i<out.hiddenSize;i++){out.b1[i]=update("b1",i,out.b1[i],sums.b1[i]);out.w2[i]=update("w2",i,out.w2[i],sums.w2[i]);
   for(let j=0;j<out.inputSize;j++)out.w1[i][j]=update("w1",i*out.inputSize+j,out.w1[i][j],sums.w1[i][j]);}
  out.b2=update("b2",0,out.b2,sums.b2);
  const loss=samples.reduce((sum,s)=>sum+0.5*(predictMLP(out,s.input)-s.target[0])**2,0)/n;
  if(!Number.isFinite(loss)||![...out.w1.flat(),...out.b1,...out.w2,out.b2].every(Number.isFinite))throw new RangeError("training diverged to a non-finite state");
  if(epoch===1||epoch===epochs||epoch%Math.max(1,Math.floor(epochs/10))===0)history.push({epoch,loss});
 }
 return {model:out,history,optimizer,trainingSamples:samples.length,epochs};
}
export function checkMLPGradients(model,sample,{step=1e-5,tolerance=2e-5}={}){
 const g=mlpGradients(model,sample),checks=[];let maxAbsoluteError=0;
 const numeric=(get,set)=>{
  const original=get();set(original+step);const plus=0.5*(predictMLP(model,sample.input)-sample.target[0])**2;
  set(original-step);const minus=0.5*(predictMLP(model,sample.input)-sample.target[0])**2;set(original);
  return (plus-minus)/(2*step);
 };
 for(let i=0;i<model.hiddenSize;i++){
  const b=numeric(()=>model.b1[i],v=>model.b1[i]=v);checks.push({parameter:"b1["+i+"]",analytic:g.b1[i],numeric:b});
  for(let j=0;j<model.inputSize;j++){const v=numeric(()=>model.w1[i][j],x=>model.w1[i][j]=x);checks.push({parameter:"w1["+i+"]["+j+"]",analytic:g.w1[i][j],numeric:v});}
  const w=numeric(()=>model.w2[i],v=>model.w2[i]=v);checks.push({parameter:"w2["+i+"]",analytic:g.w2[i],numeric:w});
 }
 const b2=numeric(()=>model.b2,v=>model.b2=v);checks.push({parameter:"b2",analytic:g.b2,numeric:b2});
 for(const c of checks)maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(c.analytic-c.numeric));
 return {passed:maxAbsoluteError<=tolerance,maxAbsoluteError,tolerance,checkedParameters:checks.length,checks};
}
