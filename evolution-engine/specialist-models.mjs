const finite=(v,n)=>{if(typeof v!=="number"||!Number.isFinite(v))throw new TypeError(n+" must be finite");return v;};
const vector=(v,n)=>{if(!Array.isArray(v)||v.length!==3)throw new TypeError(n+" must be a 3-vector");v.forEach((x,i)=>finite(x,n+"["+i+"]"));return v;};
const norm=v=>Math.hypot(...v);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function rigidBody3DStep(state,force,torque,{mass,inertia,dt}={}){
 vector(state.position,"position");vector(state.velocity,"velocity");vector(state.angularVelocity,"angularVelocity");vector(force,"force");vector(torque,"torque");
 finite(mass,"mass");finite(dt,"dt");
 if(!Array.isArray(inertia)||inertia.length!==3)throw new TypeError("inertia must be a 3-vector");
 inertia.forEach((v,i)=>finite(v,"inertia["+i+"]"));
 if(mass<=0||dt<=0||dt>0.1||inertia.some(x=>x<=0))throw new RangeError("positive mass/inertia and dt in (0,0.1] required");
 const acceleration=force.map(x=>x/mass),angularAcceleration=torque.map((x,i)=>x/inertia[i]);
 const velocity=state.velocity.map((v,i)=>v+acceleration[i]*dt),position=state.position.map((v,i)=>v+velocity[i]*dt);
 const angularVelocity=state.angularVelocity.map((v,i)=>v+angularAcceleration[i]*dt);
 return {position,velocity,angularVelocity,acceleration,angularAcceleration,kineticEnergy:0.5*mass*dot(velocity,velocity)+0.5*inertia.reduce((s,I,i)=>s+I*angularVelocity[i]**2,0)};
}
export function contactPenalty3D({position,velocity,radius,planeZ=0,stiffness=10000,damping=20,friction=0.3}={}){
 vector(position,"position");vector(velocity,"velocity");[radius,planeZ,stiffness,damping,friction].forEach((v,i)=>finite(v,"contact parameter "+i));
 if(radius<=0||stiffness<=0||damping<0||friction<0||friction>2)throw new RangeError("invalid contact parameters");
 const penetration=Math.max(0,planeZ+radius-position[2]),normal=Math.max(0,stiffness*penetration-damping*Math.min(0,velocity[2]));
 const tangentialSpeed=Math.hypot(velocity[0],velocity[1]),limit=friction*normal,scale=tangentialSpeed?Math.min(1,limit/tangentialSpeed):0;
 return {penetration,normalForce:[0,0,normal],frictionForce:[-velocity[0]*scale,-velocity[1]*scale,0],contact:penetration>0,model:"penalty contact; stiffness-dependent, not a complementarity solver"};
}
export function optimizeTrapezoid1D({distance,maxVelocity,maxAcceleration,dt=0.01}={}){
 [distance,maxVelocity,maxAcceleration,dt].forEach((v,i)=>finite(v,"trajectory parameter "+i));
 if(distance<=0||maxVelocity<=0||maxAcceleration<=0||dt<=0||dt>1)throw new RangeError("positive bounded trajectory parameters required");
 const ramp=maxVelocity/maxAcceleration,accelDistance=0.5*maxAcceleration*ramp*ramp;
 const triangular=2*accelDistance>=distance,vPeak=triangular?Math.sqrt(distance*maxAcceleration):maxVelocity,tAccel=vPeak/maxAcceleration,tCruise=triangular?0:(distance-2*accelDistance)/maxVelocity,total=2*tAccel+tCruise,points=[];
 const count=Math.ceil(total/dt);
 if(count>100000)throw new RangeError("trajectory sample budget exceeded");
 for(let i=0;i<=count;i++){const t=Math.min(total,i*dt);let x,v,a;
  if(t<tAccel){a=maxAcceleration;v=a*t;x=0.5*a*t*t;}
  else if(t<tAccel+tCruise){a=0;v=vPeak;x=0.5*maxAcceleration*tAccel*tAccel+vPeak*(t-tAccel);}
  else{const q=total-t;a=-maxAcceleration;v=maxAcceleration*q;x=distance-0.5*maxAcceleration*q*q;}
  points.push({t,x:Math.min(distance,Math.max(0,x)),v,a});
 }
 points[points.length-1]={t:total,x:distance,v:0,a:0};
 return {profile:triangular?"triangular":"trapezoidal",duration:total,peakVelocity:vPeak,points};
}
export function swarmConsensusStep(agents,{separation=0.5,cohesion=0.1,alignment=0.1,maxSpeed=2,dt=0.05}={}){
 if(!Array.isArray(agents)||agents.length<2||agents.length>200)throw new RangeError("swarm must contain 2–200 agents");
 [separation,cohesion,alignment,maxSpeed,dt].forEach((v,i)=>finite(v,"swarm parameter "+i));
 if(separation<0||cohesion<0||alignment<0||maxSpeed<=0||dt<=0||dt>0.2)throw new RangeError("invalid swarm parameters");
 const out=agents.map((a,i)=>{vector(a.position,"agent position");vector(a.velocity,"agent velocity");let sep=[0,0,0],center=[0,0,0],avg=[0,0,0],n=0;
  agents.forEach((b,j)=>{if(i===j)return;const d=a.position.map((x,k)=>x-b.position[k]),r=norm(d);if(r<1e-9)return;n++;center=center.map((x,k)=>x+b.position[k]);avg=avg.map((x,k)=>x+b.velocity[k]);if(r<separation)sep=sep.map((x,k)=>x+d[k]/(r*r));});
  if(!n)return {...a,position:a.position.map((x,k)=>x+a.velocity[k]*dt)};
  const accel=sep.map((x,k)=>separation*x+cohesion*(center[k]/n-a.position[k])+alignment*(avg[k]/n-a.velocity[k]));
  let v=a.velocity.map((x,k)=>x+accel[k]*dt),speed=norm(v);if(speed>maxSpeed)v=v.map(x=>x*maxSpeed/speed);
  return {position:a.position.map((x,k)=>x+v[k]*dt),velocity:v};
 });
 let minSeparation=Infinity;for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++)minSeparation=Math.min(minSeparation,norm(out[i].position.map((x,k)=>x-out[j].position[k])));
 return {agents:out,minSeparation,collision:minSeparation<separation*0.25,model:"bounded local consensus/repulsion; no communication delay or obstacle model"};
}
export function diodeTransientRC({supply,resistance,capacitance,diodeIs=1e-12,thermalVoltage=0.02585,steps=100,dt=1e-5,initialVoltage=0}={}){
 [supply,resistance,capacitance,diodeIs,thermalVoltage,dt,initialVoltage].forEach((v,i)=>finite(v,"transient parameter "+i));
 if(resistance<=0||capacitance<=0||diodeIs<=0||thermalVoltage<=0||!Number.isInteger(steps)||steps<1||steps>20000||dt<=0||dt>0.01)throw new RangeError("invalid diode transient bounds");
 let voltage=initialVoltage;const trace=[];
 for(let k=0;k<=steps;k++){
  const t=k*dt;trace.push({t,voltage});
  if(k===steps)break;
  const f=v=>capacitance*(v-voltage)/dt-(supply-v)/resistance+diodeIs*(Math.exp(Math.min(40,v/thermalVoltage))-1);
  const df=v=>capacitance/dt+1/resistance+(diodeIs/thermalVoltage)*Math.exp(Math.min(40,v/thermalVoltage));
  let x=voltage,converged=false;
  for(let n=0;n<30;n++){const step=f(x)/df(x),next=x-Math.max(-0.25,Math.min(0.25,step));if(!Number.isFinite(next))break;if(Math.abs(next-x)<1e-10){x=next;converged=true;break;}x=next;}
  if(!converged||x< -1||x>supply+1)throw new Error("implicit diode transient Newton iteration failed at t="+t);
  voltage=x;
 }
 return {trace,finalVoltage:voltage,method:"backward-Euler with damped Newton; single diode-RC teaching circuit"};
}
export function acRCResponse({resistance,capacitance,frequencies}={}){
 [resistance,capacitance].forEach((v,i)=>finite(v,"RC parameter "+i));
 if(resistance<=0||capacitance<=0||!Array.isArray(frequencies)||frequencies.length<1||frequencies.length>1000)throw new RangeError("invalid RC sweep");
 const response=frequencies.map(f=>{finite(f,"frequency");if(f<0)throw new RangeError("frequency cannot be negative");const w=2*Math.PI*f,den=1+(w*resistance*capacitance)**2;return {frequency:f,real:1/den,imaginary:-w*resistance*capacitance/den,magnitude:1/Math.sqrt(den),phase:-Math.atan(w*resistance*capacitance)};});
 return {response,topology:"series R, shunt C, output across C",unit:"V/V"};
}
export function buckConverterAverage({vin,duty,loadResistance,inductance,capacitance,frequency}={}){
 [vin,duty,loadResistance,inductance,capacitance,frequency].forEach((v,i)=>finite(v,"buck parameter "+i));
 if(vin<=0||duty<=0||duty>=0.95||loadResistance<=0||inductance<=0||capacitance<=0||frequency<1000||frequency>1e7)throw new RangeError("buck model parameters outside bounded range");
 const vout=vin*duty,iout=vout/loadResistance,deltaIL=vin*duty*(1-duty)/(inductance*frequency),deltaV=deltaIL/(8*frequency*capacitance);
 return {vout,iout,inductorRipplePeakToPeak:deltaIL,capacitorRippleApprox:deltaV,continuousConduction:iout>deltaIL/2,model:"ideal CCM averaged buck; excludes switch losses, ESR and control-loop dynamics"};
}
export function coulombPair3D({q1,q2,position1,position2,epsilonR=1,softening=1e-9}={}){
 vector(position1,"position1");vector(position2,"position2");[q1,q2,epsilonR,softening].forEach((v,i)=>finite(v,"electrostatic parameter "+i));
 if(epsilonR<=0||softening<=0)throw new RangeError("permittivity and softening must be positive");
 const d=position1.map((x,i)=>position2[i]-x),r2=dot(d,d)+softening*softening,r=Math.sqrt(r2),k=8.9875517923e9/epsilonR,scale=k*q1*q2/(r2*r);
 const forceOn1=d.map(x=>scale*x);
 return {forceOn1,forceOn2:forceOn1.map(x=>-x),potentialEnergy:k*q1*q2/r,softenedDistance:r,model:"softened pairwise Coulomb; no long-range Ewald/PME"};
}
export function validateLJForceField({epsilon,sigma,cutoff,mass=1,units="reduced"}={}){
 [epsilon,sigma,cutoff,mass].forEach((v,i)=>finite(v,"force-field parameter "+i));
 if(epsilon<=0||sigma<=0||cutoff<=0||mass<=0||cutoff<2.5*sigma||cutoff>20*sigma||!["reduced","SI"].includes(units))throw new RangeError("force-field parameters or units invalid");
 const r=sigma*2**(1/6),u=4*epsilon*((sigma/r)**12-(sigma/r)**6),f=24*epsilon/r*(2*(sigma/r)**12-(sigma/r)**6);
 return {valid:true,units,minimumDistance:r,minimumEnergy:u,forceAtMinimum:f,cutoffRatio:cutoff/sigma,checks:["positive parameters","cutoff >= 2.5 sigma","declared unit system"],limitation:"parameter syntax and internal consistency only; not empirical force-field validation"};
}
export function validateTriangleMesh({vertices,faces,maxVertices=50000,maxFaces=100000}={}){
 if(!Array.isArray(vertices)||!Array.isArray(faces)||vertices.length<4||vertices.length>maxVertices||faces.length<4||faces.length>maxFaces)throw new RangeError("mesh size outside bounded range");
 vertices.forEach((v,i)=>vector(v,"vertex "+i));const edges=new Map(),used=new Set();
 for(const [i,f] of faces.entries()){
  if(!Array.isArray(f)||f.length!==3||f.some(x=>!Number.isInteger(x)||x<0||x>=vertices.length)||new Set(f).size!==3)throw new TypeError("invalid triangle "+i);
  const a=vertices[f[0]],b=vertices[f[1]],c=vertices[f[2]],area=norm(cross(b.map((x,k)=>x-a[k]),c.map((x,k)=>x-a[k])))/2;
  if(area<1e-12)throw new RangeError("degenerate triangle "+i);
  for(let j=0;j<3;j++){const u=f[j],v=f[(j+1)%3],key=Math.min(u,v)+":"+Math.max(u,v),direction=u<v?1:-1;const e=edges.get(key)||{count:0,balance:0};e.count++;e.balance+=direction;edges.set(key,e);used.add(u);}
 }
 const boundaryEdges=[...edges.values()].filter(e=>e.count===1).length,nonManifoldEdges=[...edges.values()].filter(e=>e.count>2).length,inconsistentWinding=[...edges.values()].filter(e=>e.count===2&&e.balance!==0).length;
 return {valid:nonManifoldEdges===0&&inconsistentWinding===0,watertight:boundaryEdges===0&&nonManifoldEdges===0,consistentlyOriented:inconsistentWinding===0,vertices:vertices.length,faces:faces.length,unusedVertices:vertices.length-used.size,boundaryEdges,nonManifoldEdges,inconsistentWinding,bounds:[0,1,2].map(k=>[Math.min(...vertices.map(v=>v[k])),Math.max(...vertices.map(v=>v[k]))]),limitation:"topology, winding and degeneracy checks; no geometric self-intersection test"};
}
export function sliceTriangleMeshZ({vertices,faces,z}={}){
 finite(z,"slice z");const mesh=validateTriangleMesh({vertices,faces}),segments=[];
 for(const f of faces){const p=f.map(i=>vertices[i]),hits=[];
  for(let i=0;i<3;i++){const a=p[i],b=p[(i+1)%3],da=a[2]-z,db=b[2]-z;if((da<=0&&db>0)||(db<=0&&da>0)){const t=da/(da-db);hits.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}}
  if(hits.length===2)segments.push(hits);
 }
 return {z,segments,segmentCount:segments.length,meshWatertight:mesh.watertight,limitation:"triangle-plane intersection segments only; contour stitching, offsets and infill are not generated"};
}
export function verifyGcodeStatic({gcode,profile={minX:0,maxX:220,minY:0,maxY:220,minZ:0,maxZ:250,maxFeed:12000,maxTemp:300}}={}){
 if(typeof gcode!=="string"||gcode.length>200000)throw new RangeError("G-code must be text up to 200 kB");
 const keys=["minX","maxX","minY","maxY","minZ","maxZ","maxFeed","maxTemp"];keys.forEach(k=>finite(profile[k],"profile."+k));
 if(profile.minX>=profile.maxX||profile.minY>=profile.maxY||profile.minZ>=profile.maxZ||profile.maxFeed<=0||profile.maxTemp<=0)throw new RangeError("invalid machine profile");
 // G92 is deliberately excluded until coordinate-reset semantics are implemented.
 const allowed=new Set(["G0","G1","G90","G91","M82","M83","M104","M109","M140","M190","M106","M107","M84","M400"]);
 const parametersByCommand={
  G0:new Set(["X","Y","Z","E","F"]),G1:new Set(["X","Y","Z","E","F"]),
  G90:new Set(),G91:new Set(),M82:new Set(),M83:new Set(),
  M104:new Set(["S"]),M109:new Set(["S","R"]),M140:new Set(["S"]),M190:new Set(["S"]),
  M106:new Set(["S"]),M107:new Set(),M84:new Set(),M400:new Set()
 };
 let x=0,y=0,z=0,e=0,absolute=true,extruderAbsolute=true;
 const errors=[],commands=[];
 for(const [i,line] of gcode.split(/\r?\n/).entries()){
  const clean=line.split(";")[0].trim();if(!clean)continue;
  const tokens=clean.split(/\s+/),code=tokens[0].toUpperCase();
  if(!allowed.has(code)){errors.push({line:i+1,reason:"command-not-allowlisted",code});continue;}
  const args={};
  for(const token of tokens.slice(1)){
   const match=token.match(/^([A-Z])(-?(?:\d+\.?\d*|\.\d+))$/i);
   if(!match){errors.push({line:i+1,reason:"invalid-parameter",token});continue;}
   const key=match[1].toUpperCase(),value=Number(match[2]);
   if(Object.hasOwn(args,key)){errors.push({line:i+1,reason:"duplicate-parameter",parameter:key});continue;}
   if(!parametersByCommand[code].has(key)){errors.push({line:i+1,reason:"parameter-not-allowed-for-command",parameter:key,code});continue;}
   if(!Number.isFinite(value)){errors.push({line:i+1,reason:"non-finite-parameter",parameter:key});continue;}
   args[key]=value;
  }
  if(code==="G90")absolute=true;
  else if(code==="G91")absolute=false;
  else if(code==="M82")extruderAbsolute=true;
  else if(code==="M83")extruderAbsolute=false;
  if(code==="G0"||code==="G1"){
   const nx=args.X===undefined?x:(absolute?args.X:x+args.X);
   const ny=args.Y===undefined?y:(absolute?args.Y:y+args.Y);
   const nz=args.Z===undefined?z:(absolute?args.Z:z+args.Z);
   const ne=args.E===undefined?e:(extruderAbsolute?args.E:e+args.E);
   if([nx,ny,nz,ne].some(v=>!Number.isFinite(v))||nx<profile.minX||nx>profile.maxX||ny<profile.minY||ny>profile.maxY||nz<profile.minZ||nz>profile.maxZ||Math.abs(ne-e)>1000)
    errors.push({line:i+1,reason:"motion-or-extrusion-out-of-bounds"});
   if(args.F!==undefined&&(args.F<=0||args.F>profile.maxFeed))errors.push({line:i+1,reason:"feedrate-out-of-bounds"});
   x=nx;y=ny;z=nz;e=ne;
  }
  if(["M104","M109","M140","M190"].includes(code)){
   const temp=args.S??args.R;
   if(temp!==undefined&&(temp<0||temp>profile.maxTemp))errors.push({line:i+1,reason:"temperature-out-of-bounds"});
  }
  if(code==="M106"&&args.S!==undefined&&(args.S<0||args.S>255))errors.push({line:i+1,reason:"fan-speed-out-of-bounds"});
  commands.push({line:i+1,code});
 }
 return {valid:errors.length===0,errors,commands,finalPosition:{x,y,z},hardwareExecution:false,limitation:"static allowlist and profile-bounds check only; unsupported commands fail closed; not firmware-specific certification or execution"};
}
export function thermalStress1D({initialTemperature,ambientTemperature,heatInput,conductivity,area,length,expansionCoefficient,youngsModulus,dt,steps=100}={}){
 [initialTemperature,ambientTemperature,heatInput,conductivity,area,length,expansionCoefficient,youngsModulus,dt].forEach((v,i)=>finite(v,"thermal parameter "+i));
 if(conductivity<=0||area<=0||length<=0||youngsModulus<=0||expansionCoefficient<0||dt<=0||dt>10||!Number.isInteger(steps)||steps<1||steps>10000)throw new RangeError("thermal model parameters outside bounds");
 const capacity=conductivity*area/length,temperature=initialTemperature,trace=[];let t=temperature;
 for(let i=0;i<=steps;i++){trace.push({time:i*dt,temperature:t,thermalStress:youngsModulus*expansionCoefficient*(t-ambientTemperature)});if(i<steps)t+=dt*(heatInput-capacity*(t-ambientTemperature))/Math.max(1,conductivity*area*length*1000);}
 return {trace,finalTemperature:t,finalThermalStress:youngsModulus*expansionCoefficient*(t-ambientTemperature),model:"lumped 1D cooling/heating with fully constrained linear thermoelastic estimate"};
}
export function conv2dValid(input,kernel,{stride=1}={}){
 if(!Array.isArray(input)||!input.length||!Array.isArray(kernel)||!kernel.length||!Number.isInteger(stride)||stride<1||stride>8)throw new TypeError("invalid convolution input");
 const width=input[0].length,kw=kernel[0].length;if(!width||input.some(r=>!Array.isArray(r)||r.length!==width)||kernel.some(r=>!Array.isArray(r)||r.length!==kw)||kw<1||kernel.length>input.length||kw>width)throw new RangeError("invalid rectangular tensor shapes");
 [...input.flat(),...kernel.flat()].forEach((v,i)=>finite(v,"tensor["+i+"]"));
 const out=[];for(let y=0;y<=input.length-kernel.length;y+=stride){const row=[];for(let x=0;x<=width-kw;x+=stride){let sum=0;for(let ky=0;ky<kernel.length;ky++)for(let kx=0;kx<kw;kx++)sum+=input[y+ky][x+kx]*kernel[ky][kx];row.push(sum);}out.push(row);}return out;
}
export function evaluateBinaryClassifier({actual,predicted,threshold=0.5}={}){
 if(!Array.isArray(actual)||!Array.isArray(predicted)||actual.length!==predicted.length||actual.length<1||actual.length>100000)throw new RangeError("actual/predicted arrays must have equal bounded lengths");
 finite(threshold,"threshold");if(threshold<0||threshold>1)throw new RangeError("threshold must be in [0,1]");
 let tp=0,tn=0,fp=0,fn=0;for(let i=0;i<actual.length;i++){if(![0,1].includes(actual[i])||![0,1].includes(predicted[i]))throw new TypeError("labels must be binary");if(actual[i]===1&&predicted[i]===1)tp++;else if(actual[i]===0&&predicted[i]===0)tn++;else if(actual[i]===0)fp++;else fn++;}
 const precision=tp+fp?tp/(tp+fp):0,recall=tp+fn?tp/(tp+fn):0,f1=precision+recall?2*precision*recall/(precision+recall):0,accuracy=(tp+tn)/actual.length;
 return {count:actual.length,tp,tn,fp,fn,accuracy,precision,recall,f1,balancedAccuracy:((tp+fn?recall:0)+(tn+fp?tn/(tn+fp):0))/2,threshold,limitation:"metrics on supplied labels only; calibration and data-leakage prevention require separate probability and split provenance"};
}

/**
 * One bounded rigid-body integration step.
 * Convention: quaternion [w,x,y,z] maps body coordinates to world coordinates;
 * angular velocity and applied torque are expressed in body coordinates.
 * Diagonal body-frame inertia only; no external attitude constraints.
 */
export function rigidBodyQuaternionStep(state, force, torque, {mass,inertia,dt}={}) {
  if (!state || typeof state !== "object") throw new TypeError("state must be an object");
  vector(state.position,"position");
  vector(state.velocity,"velocity");
  vector(state.angularVelocity,"angularVelocity");
  vector(force,"force");
  vector(torque,"torque");
  if (!Array.isArray(state.orientation) || state.orientation.length!==4) throw new TypeError("orientation must be quaternion [w,x,y,z]");
  state.orientation.forEach((v,i)=>finite(v,"orientation["+i+"]"));
  if (!Array.isArray(inertia) || inertia.length!==3) throw new TypeError("inertia must be a 3-vector");
  finite(mass,"mass"); finite(dt,"dt"); inertia.forEach((v,i)=>finite(v,"inertia["+i+"]"));
  if (mass<=0 || inertia.some(v=>v<=0) || dt<=0 || dt>0.01) throw new RangeError("positive mass/inertia and dt in (0,0.01] required");
  const qn=norm(state.orientation);
  if (qn<1e-12 || Math.abs(qn-1)>1e-3) throw new RangeError("orientation quaternion must be normalized within 1e-3");
  const q=state.orientation.map(v=>v/qn);
  const Iw=state.angularVelocity.map((v,i)=>inertia[i]*v);
  const gyro=cross(state.angularVelocity,Iw);
  const angularAcceleration=torque.map((v,i)=>(v-gyro[i])/inertia[i]);
  const omega=state.angularVelocity.map((v,i)=>v+angularAcceleration[i]*dt);
  const acceleration=force.map(v=>v/mass);
  const velocity=state.velocity.map((v,i)=>v+acceleration[i]*dt);
  const position=state.position.map((v,i)=>v+velocity[i]*dt);
  const [w,x,y,z]=q;
  // Exponential-map increment is exact for constant body-frame omega over this step.
  const speed=norm(omega), halfAngle=0.5*speed*dt;
  const scale=speed>1e-14?Math.sin(halfAngle)/speed:0.5*dt;
  const dq=[Math.cos(halfAngle),omega[0]*scale,omega[1]*scale,omega[2]*scale];
  const [dw,dx,dy,dz]=dq;
  // Compose body-to-world attitude: q_next = q ⊗ dq_body.
  const nextQ=[
    w*dw-x*dx-y*dy-z*dz,
    w*dx+x*dw+y*dz-z*dy,
    w*dy-x*dz+y*dw+z*dx,
    w*dz+x*dy-y*dx+z*dw
  ];
  const nextNorm=norm(nextQ);
  if (!Number.isFinite(nextNorm) || nextNorm<1e-12) throw new Error("quaternion integration became singular");
  const orientation=nextQ.map(v=>v/nextNorm);
  const rotationalEnergy=0.5*inertia.reduce((s,I,i)=>s+I*omega[i]**2,0);
  return {position,velocity,orientation,angularVelocity:omega,acceleration,angularAcceleration,kineticEnergy:0.5*mass*dot(velocity,velocity)+rotationalEnergy,model:"semi-implicit translation + body-frame Euler rotational dynamics; diagonal inertia; normalized quaternion; bounded educational solver"};
}
